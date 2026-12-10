import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import bcrypt from "npm:bcryptjs@2.4.3";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const url = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const publicAuth = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}
function normalize(value: unknown) {
  return String(value ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
}
function maskEmail(value: string) {
  const [name, domain] = value.split("@");
  if (!domain) return "akaunti ya ZUNE iliyosajiliwa";
  return (name.length > 2 ? name.slice(0, 2) : name.slice(0, 1)) + "•••@" + domain;
}
function getRateLimitClientIp(req: Request) {
  // Supabase-hosted function requests pass through Cloudflare, which supplies the client IP.
  // Do not trust the caller-controlled first value in X-Forwarded-For for security rate limits.
  return req.headers.get("cf-connecting-ip")?.trim() || "unknown";
}
async function rateAllowed(action: string, storeName: string, req: Request) {
  const ip = getRateLimitClientIp(req);
  const raw = new TextEncoder().encode(action + "|" + storeName.toLowerCase() + "|" + ip);
  const digest = await crypto.subtle.digest("SHA-256", raw);
  const key = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
  const { data, error } = await admin.rpc("zune_seller_portal_rate_limit", {
    p_key: key, p_limit: action === "login" ? 8 : 5, p_window_seconds: 900,
  });
  return !error && data === true;
}
async function setupInfo(storeName: string) {
  const { data, error } = await admin.rpc("zune_seller_portal_setup_info", { p_store_name: storeName });
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data;
}
async function identityInfo(storeName: string) {
  const { data, error } = await admin.rpc("zune_seller_portal_get_identity", { p_store_name: storeName });
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data;
}
async function lookupApplication(storeName: string) {
  const escaped = storeName.replace(/[\\%_]/g, "\\$&");
  let { data, error } = await admin.from("seller_applications").select("status")
    .ilike("store_name", escaped).order("created_at", { ascending: false }).limit(1);
  if (error) throw error;
  if (!data?.length) {
    ({ data, error } = await admin.from("seller_applications").select("status")
      .ilike("business_name", escaped).order("created_at", { ascending: false }).limit(1));
    if (error) throw error;
  }
  return data?.[0] ?? null;
}
async function emailMatchesOwner(target: any) {
  const { data, error } = await admin.auth.admin.getUserById(target.owner_id);
  return !error && !!data.user?.email &&
    data.user.email.trim().toLowerCase() === String(target.owner_email).trim().toLowerCase();
}
async function sendOwnerOtp(email: string) {
  const { error } = await publicAuth.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (error) throw error;
}
async function verifyOwnerOtp(email: string, token: string, ownerId: string) {
  const { data, error } = await publicAuth.auth.verifyOtp({ email, token, type: "email" });
  return !error && !!data.user && data.user.id === ownerId;
}
async function createSellerSession(syntheticEmail: string) {
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: syntheticEmail });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) throw new Error("Could not create seller session");
  const { data: verified, error: verifyError } = await publicAuth.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
  if (verifyError || !verified.session) throw new Error("Could not establish seller session");
  return verified.session;
}
function sessionPayload(session: any) {
  return {
    access_token: session.access_token, refresh_token: session.refresh_token,
    expires_in: session.expires_in, expires_at: session.expires_at,
    token_type: session.token_type, user: session.user,
  };
}
async function lookupStore(storeName: string) {
  const target = await setupInfo(storeName);
  if (target?.owner_email) {
    const identity = await identityInfo(storeName);
    return { status: "ready", has_password: !!identity };
  }
  const application = await lookupApplication(storeName);
  const status = String(application?.status || "").toLowerCase();
  if (status === "approved") return { status: "approved_no_store" };
  if (["pending", "under_review", "needs_info", "more_info_required"].includes(status)) return { status: "pending" };
  if (status === "rejected") return { status: "rejected" };
  return { status: "not_found" };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  try {
    const body = await req.json();
    const action = String(body.action || "");
    const storeName = normalize(body.store_name);
    if (!storeName) return reply(400, { ok: false, error: "Weka jina la duka." });

    if (action === "lookup-store") {
      if (!await rateAllowed(action, storeName, req)) return reply(429, { ok: false, error: "Umejaribu mara nyingi. Subiri dakika 15." });
      return reply(200, { ok: true, ...await lookupStore(storeName) });
    }

    if (action === "request-otp" || action === "request-reset-otp") {
      if (!await rateAllowed(action, storeName, req)) return reply(429, { ok: false, error: "Umejaribu mara nyingi. Subiri dakika 15 kisha ujaribu tena." });
      const target = await setupInfo(storeName);
      if (!target?.owner_email || !await emailMatchesOwner(target)) {
        return reply(404, { ok: false, error: "Duka halijapatikana au umiliki wake haujathibitishwa." });
      }
      const existing = await identityInfo(storeName);
      if (action === "request-otp" && existing) return reply(409, { ok: false, error: "Seller Password tayari imetengenezwa. Ingia au chagua umesahau password." });
      if (action === "request-reset-otp" && !existing) return reply(404, { ok: false, error: "Seller Password haijaanzishwa." });
      await sendOwnerOtp(target.owner_email);
      return reply(200, { ok: true, email_hint: maskEmail(target.owner_email), message: "OTP imetumwa kwenye akaunti ya ZUNE iliyosajiliwa." });
    }

    if (action === "complete-setup" || action === "reset-password") {
      if (!await rateAllowed(action, storeName, req)) return reply(429, { ok: false, error: "Umejaribu mara nyingi. Subiri dakika 15." });
      const token = String(body.otp || "").trim();
      const password = String(body.password || "");
      if (!/^\d{8}$/.test(token)) return reply(400, { ok: false, error: "Weka OTP yenye tarakimu 8." });
      if (password.length < 8 || password.length > 128) return reply(400, { ok: false, error: "Seller Password lazima iwe na angalau herufi 8." });
      const target = await setupInfo(storeName);
      if (!target?.owner_email || !await emailMatchesOwner(target) || !await verifyOwnerOtp(target.owner_email, token, target.owner_id)) {
        return reply(401, { ok: false, error: "OTP si sahihi au muda wake umeisha. Omba OTP mpya." });
      }
      const existing = await identityInfo(storeName);
      if (action === "complete-setup" && existing) return reply(409, { ok: false, error: "Seller Password tayari imetengenezwa. Tumia kurejesha password." });
      if (action === "reset-password" && !existing) return reply(404, { ok: false, error: "Akaunti ya Seller Dashboard haijaanzishwa." });

      let authUserId = existing?.auth_user_id;
      let syntheticEmail = existing?.synthetic_email;
      let createdUser = false;
      if (!existing) {
        syntheticEmail = "seller-" + target.store_id + "@seller.zune.invalid";
        const random = new Uint8Array(32);
        crypto.getRandomValues(random);
        const internalPassword = Array.from(random).map((b) => b.toString(16).padStart(2, "0")).join("") + "aA9!";
        const { data: created, error: createError } = await admin.auth.admin.createUser({
          email: syntheticEmail, password: internalPassword, email_confirm: true,
          user_metadata: { zune_account_type: "seller_portal", zune_store_id: target.store_id },
        });
        if (createError || !created.user) throw new Error("Seller identity could not be created");
        authUserId = created.user.id;
        createdUser = true;
      }
      const passwordHash = bcrypt.hashSync(password, 12);
      const { error: saveError } = await admin.rpc("zune_seller_portal_save_identity", {
        p_store_id: target.store_id, p_owner_id: target.owner_id, p_auth_user_id: authUserId,
        p_synthetic_email: syntheticEmail, p_password_hash: passwordHash,
      });
      if (saveError) {
        if (createdUser && authUserId) await admin.auth.admin.deleteUser(authUserId);
        throw saveError;
      }
      const session = await createSellerSession(syntheticEmail);
      return reply(200, { ok: true, session: sessionPayload(session), message: "Seller Password imehifadhiwa." });
    }

    if (action === "login") {
      if (!await rateAllowed("login", storeName, req)) return reply(429, { ok: false, error: "Umejaribu mara nyingi. Subiri dakika 15." });
      const password = String(body.password || "");
      if (!password || password.length > 128) return reply(401, { ok: false, error: "Jina la duka au password si sahihi." });
      const identity = await identityInfo(storeName);
      if (!identity || !bcrypt.compareSync(password, identity.password_hash)) {
        return reply(401, { ok: false, error: "Jina la duka au password si sahihi." });
      }
      if (password.length < 8) {
        return reply(409, { ok: false, code: "PASSWORD_UPGRADE_REQUIRED", error: "Password ya zamani inahitaji kubadilishwa." });
      }
      const session = await createSellerSession(identity.synthetic_email);
      return reply(200, { ok: true, session: sessionPayload(session), message: "Umeingia kwenye Seller Dashboard." });
    }
    return reply(400, { ok: false, error: "Ombi halitambuliki." });
  } catch (error) {
    console.error("seller-portal-auth error", error);
    return reply(500, { ok: false, error: "Imeshindikana kukamilisha ombi kwa sasa. Jaribu tena." });
  }
});