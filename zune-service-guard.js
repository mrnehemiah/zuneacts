const SUPABASE_URL = "https://rpkogiieegqgxqbzwxwo.supabase.co";
const SUPABASE_KEY = "sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf";
const MODULE_KEY = "seller_dashboard";
const SESSION_KEYS = ["sb-rpkogiieegqgxqbzwxwo-auth-token","zune-seller-portal-auth"];

const SELLER_APPLICATION_URL = "https://mrnehemiah.github.io/seller-application.html";
const SELLER_ONBOARDING_PAGES = new Set(["index.html", "setup.html", "setup-verify.html", "store-setup.html", "storefront.html"]);


function isSellerOnboardingPath() {
  if (location.pathname.endsWith("/")) return true;
  const page = location.pathname.split("/").filter(Boolean).pop() || "index.html";
  return SELLER_ONBOARDING_PAGES.has(page);
}

async function sellerRpc(name, token) {
  const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/" + encodeURIComponent(name), {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store"
  });
  if (!response.ok) {
    const error = new Error("Seller authorization check failed (" + response.status + ")");
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function showSellerAccessScreen(kind = "unauthorized") {
  const en = (() => { try { return localStorage.getItem("zune-seller-language") === "en"; } catch (_) { return false; } })();
  const copy = {
    unauthorized: en
      ? ["Seller access restricted", "You are not approved as a ZUNE Seller. Submit a seller application through ZUNE Marketplace. You can access the Seller Dashboard after Admin approves your application."]
      : ["Huna ruhusa ya kuingia", "Hujathibitishwa kuwa seller wa ZUNE. Tafadhali tuma ombi la kuwa seller kupitia ZUNE Marketplace. Utaweza kutumia Seller Dashboard baada ya Admin kuidhinisha ombi lako."],
    pending: en
      ? ["Application under review", "Your seller application is still awaiting Admin approval. The Seller Dashboard will open once your application is approved."]
      : ["Ombi lako linasubiri", "Ombi lako la kuwa seller bado linasubiri uthibitisho wa Admin. Seller Dashboard itafunguka baada ya ombi lako kuidhinishwa."],
    rejected: en
      ? ["Seller application not approved", "Your seller application has not been approved. You may review or submit your request through ZUNE Marketplace."]
      : ["Ombi halijaidhinishwa", "Ombi lako la kuwa seller halijaidhinishwa. Unaweza kupitia au kutuma ombi lako kupitia ZUNE Marketplace."],
    failure: en
      ? ["We could not verify seller access", "Access is blocked for your protection because ZUNE could not verify your seller approval. Check your connection and try again."]
      : ["Imeshindikana kuthibitisha ruhusa", "Ufikiaji umezuiwa kwa usalama wako kwa sababu mfumo haukuweza kuthibitisha idhini yako ya seller. Hakikisha intaneti ipo kisha ujaribu tena."]
  }[kind];
  const title = copy[0], message = copy[1];
  const applyLabel = en ? "APPLY TO BECOME A SELLER" : "OMBA KUWA SELLER";
  const retryLabel = en ? "TRY AGAIN" : "JARIBU TENA";
  document.documentElement.innerHTML = `<head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
    <meta name="theme-color" content="#f5f8f6"><title>ZUNE · Seller Access</title>
    <style>
      *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:22px;background:radial-gradient(ellipse at 50% 0%,#e7f4ec,#f6f8f6 68%);color:#18382d;font-family:Inter,"DM Sans",system-ui,sans-serif}
      .card{width:min(100%,470px);padding:clamp(24px,6vw,38px);text-align:center;border:1px solid #dce9e0;border-radius:26px;background:linear-gradient(145deg,#fff,#f9fcfa);box-shadow:0 24px 70px #123d2414}
      .logo{width:58px;height:58px;margin:0 auto 18px;display:grid;place-items:center;border-radius:18px;background:linear-gradient(145deg,#0c7654,#064331);color:#fff;font-size:26px;font-weight:1000;box-shadow:0 10px 24px #07513f30}
      .tag{display:inline-flex;padding:8px 12px;border:1px solid #d5e8dc;border-radius:30px;background:#eff8f2;color:#176447;font-size:10px;font-weight:900;letter-spacing:1.2px}
      h1{font-size:clamp(24px,6vw,31px);line-height:1.2;margin:18px 0 10px}.desc{font-size:14px;line-height:1.8;color:#617269;margin:0 auto 20px}
      .apply{display:flex;min-height:50px;align-items:center;justify-content:center;padding:0 20px;border-radius:13px;background:linear-gradient(135deg,#0b7955,#07513f);color:#fff;text-decoration:none;font-size:12px;font-weight:900;letter-spacing:.4px;box-shadow:0 10px 22px #07513f22}
      .retry{display:inline-block;margin-top:16px;color:#557065;text-decoration:none;font-size:12px;font-weight:800}
      .foot{margin-top:24px;color:#91a098;font-size:10px;letter-spacing:1.3px;font-weight:800}
    </style></head><body><main class="card"><div class="logo">Z</div>
    <span class="tag">ZUNE SELLER ACCESS</span><h1>${title}</h1><p class="desc">${message}</p>
    <a class="apply" href="${SELLER_APPLICATION_URL}">${applyLabel} <span aria-hidden="true">&nbsp;↗</span></a>
    <a class="retry" href="./index.html">${retryLabel}</a><div class="foot">DUKA LAKO. BIASHARA YAKO.</div></main></body>`;
  document.documentElement.style.visibility = "visible";
}

async function enforceSellerAuthorization(token) {
  if (isSellerOnboardingPath()) return true;
  if (!token) {
    showSellerAccessScreen("unauthorized");
    return false;
  }
  try {
    const owner = await sellerRpc("zune_seller_owner_id", token);
    if (owner) return true;

    // An approved seller who has not created a store yet must complete the
    // existing onboarding flow, not enter the seller workspace.
    const context = await sellerRpc("zune_seller_portal_store_setup_context", token).catch(() => null);
    const setup = Array.isArray(context) ? context[0] : context;
    const status = String(setup?.application_status || "").toLowerCase();
    if (setup && status === "approved" && !setup.store_exists) {
      location.replace("./store-setup.html");
      return false;
    }
    if (status === "pending" || status === "under_review") {
      showSellerAccessScreen("pending");
      return false;
    }
    if (status === "rejected") {
      showSellerAccessScreen("rejected");
      return false;
    }
    showSellerAccessScreen("unauthorized");
    return false;
  } catch (error) {
    console.error("ZUNE seller authorization:", error);
    showSellerAccessScreen("failure");
    return false;
  }
}

function readSession() {
  const now = Math.floor(Date.now() / 1000);
  const candidates = [];
  for (const key of SESSION_KEYS) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      if (!value?.access_token) continue;
      const expiresAt = Number(value.expires_at || (value.expires_in ? now + Number(value.expires_in) : 0));
      candidates.push({ key, value, expiresAt });
    } catch (_) {}
  }
  if (!candidates.length) return null;

  // Prefer a usable, unexpired Supabase session over a stale legacy copy.
  const usable = candidates.filter(item => !item.expiresAt || item.expiresAt > now + 30);
  const pool = usable.length ? usable : candidates;
  pool.sort((a, b) => b.expiresAt - a.expiresAt);
  return { key: pool[0].key, value: pool[0].value };
}

async function refreshSession(entry) {
  const refreshToken = entry?.value?.refresh_token;
  if (!refreshToken) return null;
  const response = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
    cache: "no-store"
  });
  if (!response.ok) return null;
  const refreshed = await response.json();
  if (!refreshed?.access_token || !refreshed?.refresh_token) return null;
  const next = {
    ...entry.value,
    ...refreshed,
    expires_at: refreshed.expires_at ||
      (refreshed.expires_in ? Math.floor(Date.now() / 1000) + refreshed.expires_in : entry.value.expires_at)
  };
  try { localStorage.setItem(entry.key, JSON.stringify(next)); } catch (_) {}
  return { key: entry.key, value: next };
}

function showAccessScreen(heading, message, isFailure = false) {
  document.documentElement.innerHTML = `<head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="theme-color" content="#071d17"><title>Huduma · ZUNE</title>
    <style>
      *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:22px;background:radial-gradient(ellipse at 50% 0%,#155b43,#061812 75%);color:#f5f8f6;font-family:Inter,system-ui,sans-serif}
      .card{width:min(100%,460px);padding:30px 24px;text-align:center;border:1px solid #ffffff25;border-radius:26px;background:linear-gradient(145deg,#ffffff16,#ffffff08);box-shadow:0 24px 70px #0008}
      .logo{width:54px;height:54px;margin:0 auto 14px;display:grid;place-items:center;border-radius:17px;background:linear-gradient(145deg,#f0d89b,#b98738);color:#163326;font-size:25px;font-weight:1000}
      .tag{display:inline-block;padding:8px 12px;border:1px solid #d7bd8050;border-radius:30px;color:#f1dca5;font-size:10px;font-weight:900;letter-spacing:1.4px}
      h1{font-size:clamp(23px,6vw,30px);margin:18px 0 10px}.desc{font-size:14px;line-height:1.8;color:#c3d5ca;margin:0 auto 12px}
      button{margin-top:18px;min-height:47px;padding:0 24px;border:0;border-radius:13px;background:linear-gradient(135deg,#e9d18f,#bd9147);color:#183326;font-weight:900;font-size:13px;cursor:pointer}
    </style></head><body><main class="card"><div class="logo">Z</div>
    <span class="tag">${isFailure ? "HUDUMA HAIJATHIBITISHWA" : "HUDUMA IMESIMAMISHWA"}</span>
    <h1>${heading}</h1><p class="desc">${message}</p>
    <p class="desc">${isFailure ? "Tafadhali hakikisha intaneti ipo kisha ujaribu tena." : "Huduma itafunguliwa tena baada ya Admin kuruhusu matumizi."}</p>
    <button type="button" onclick="location.reload()">↻ Jaribu tena</button></main></body>`;
  document.documentElement.style.visibility = "visible";
}

export async function enforceZuneServiceAccess() {
  document.documentElement.style.visibility = "hidden";
  let sessionEntry = readSession();
  let token = sessionEntry?.value?.access_token || null;
  // Keep the authenticated seller token separate from the optional public
  // service-status check, which may be retried anonymously.
  let sellerToken = token;
  let refreshed = false;
  let anonymousFallback = !token;

  // Avoid sending an already-expired token; refresh it before checking access.
  const expiresAt = Number(sessionEntry?.value?.expires_at || 0);
  if (token && expiresAt && expiresAt <= Math.floor(Date.now() / 1000) + 30) {
    const next = await refreshSession(sessionEntry).catch(() => null);
    if (next?.value?.access_token) {
      sessionEntry = next;
      token = next.value.access_token;
      sellerToken = token;
      refreshed = true;
    } else {
      token = null;
      anonymousFallback = true;
    }
  }

  // Admin is allowed to enter the workspace even when seller services are paused.
  // This only grants the Admin View route; it does not create a seller identity.
  if (token) {
    try {
      const adminResponse = await fetch(SUPABASE_URL + "/rest/v1/rpc/zune_is_admin", {
        method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: "{}", cache: "no-store"
      });
      if (adminResponse.ok && await adminResponse.json() === true) {
        document.documentElement.style.visibility = "visible";
        return true;
      }
    } catch (_) {}
  }

  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const headers = { apikey: SUPABASE_KEY, "Content-Type": "application/json" };
      if (token) headers.Authorization = "Bearer " + token;
      const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/zune_system_access_status", {
        method: "POST",
        headers,
        body: "{}",
        cache: "no-store",
        signal: controller.signal
      });

      if ((response.status === 401 || response.status === 403) && token) {
        if (sessionEntry?.value?.refresh_token && !refreshed) {
          refreshed = true;
          const next = await refreshSession(sessionEntry).catch(() => null);
          if (next?.value?.access_token) {
            sessionEntry = next;
            token = next.value.access_token;
            sellerToken = token;
            continue;
          }
        }
        // This RPC exposes only public service availability flags and grants anon EXECUTE.
        // Retry as anon rather than treating an expired user session as a service lock.
        token = null;
        anonymousFallback = true;
        continue;
      }

      if (!response.ok) {
        const error = new Error("Status check failed (" + response.status + ")");
        error.status = response.status;
        throw error;
      }

      const state = await response.json();
      if (typeof state?.[MODULE_KEY] !== "boolean") {
        throw new Error("Missing " + MODULE_KEY + " service status");
      }
      if (!state[MODULE_KEY]) {
        showAccessScreen(
          MODULE_KEY === "seller_dashboard" ? "Seller Dashboard imesitishwa kwa muda" : "ZUNE Delivery imesitishwa kwa muda",
          MODULE_KEY === "seller_dashboard"
            ? "Admin amesitisha huduma hii kwa muda. Taarifa zako hazijafutwa."
            : "Admin amesitisha huduma za madereva na ufuatiliaji wa delivery kwa muda."
        );
        return false;
      }
      const sellerAllowed = await enforceSellerAuthorization(sellerToken);
      if (!sellerAllowed) return false;
      document.documentElement.style.visibility = "visible";
      return true;
    } catch (error) {
      lastError = error;
      const status = error?.status;
      const retryable = error?.name === "AbortError" ||
        !Number.isFinite(status) || status === 408 || status === 429 || status >= 500;
      if (!retryable || attempt === 3) break;
      await new Promise(resolve => setTimeout(resolve, 700 * attempt));
    } finally {
      clearTimeout(timeout);
    }
  }

  console.error("ZUNE service access verification failed:", lastError);
  showAccessScreen(
    "Hatuwezi kuthibitisha hali ya huduma",
    "Kwa usalama, ufikiaji umezuiwa kwa sababu hali ya huduma haikuthibitishwa. Huduma haijazimwa na ujumbe huu pekee haumaanishi Admin ameisimamisha.",
    true
  );
  return false;
}