import { enforceZuneServiceAccess } from "./zune-service-guard.js";
await enforceZuneServiceAccess();
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyOptionalMfa } from "./mfa-optional.js";

const SUPABASE_URL = "https://rpkogiieegqgxqbzwxwo.supabase.co";
const SUPABASE_KEY = "sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf";
const AUTH_URL = SUPABASE_URL + "/functions/v1/seller-portal-auth";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storageKey: "sb-rpkogiieegqgxqbzwxwo-auth-token",
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false
  }
});

const copy = {
  sw: {
    portal:"SELLER PORTAL", welcome:"KARIBU TENA", title:"Ingia kwenye duka lako",
    subtitle:"Tumia jina la duka na password yake kuendelea.", storeLabel:"Jina la duka",
    passwordLabel:"Password ya duka", forgot:"Umesahau password?",
    login:"INGIA KWENYE DUKA",
    footer:"Duka jipya? Omba kufungua duka kupitia ZUNE Marketplace.", help:"Unahitaji msaada?",
    passwordPlaceholder:"Ingiza password ya duka", missing:"Jaza jina la duka na password.",
    firstSetup:"Mara ya kwanza? Tengeneza password ya duka",
    loading:"Please wait...", loginError:"Store name or password is incorrect."
  },
  en: {
    portal:"SELLER PORTAL", welcome:"WELCOME BACK", title:"Sign in to your store",
    subtitle:"Continue with your store name and its password.", storeLabel:"Store name",
    passwordLabel:"Store password", forgot:"Forgot password?",
    login:"SIGN IN TO YOUR STORE",
    footer:"New store? Apply through ZUNE Marketplace.", help:"Need help?",
    passwordPlaceholder:"Enter your store password", missing:"Enter your store name and password.",
    firstSetup:"First time here? Create your store password",
    loading:"Please wait...", loginError:"Store name or password is incorrect."
  }
};

let lang = "sw";
const form = document.querySelector("#loginForm");
const nameField = document.querySelector("#storeName");
const passField = document.querySelector("#storePassword");
const message = document.querySelector("#formMessage");
const loginButton = document.querySelector("#loginButton");
const adminEmailGroup = document.querySelector("#adminEmailGroup");
const adminEmailField = document.querySelector("#adminEmail");
const adminLoginToggle = document.querySelector("#adminLoginToggle");
let adminMode = false;

adminLoginToggle?.addEventListener("click", () => {
  adminMode = !adminMode;
  adminEmailGroup.hidden = !adminMode;
  nameField.previousElementSibling.hidden = adminMode;
  nameField.closest(".field").hidden = adminMode;
  document.querySelector(".password-row").querySelector("label").textContent = adminMode ? "Password ya Admin" : copy[lang].passwordLabel;
  document.querySelector(".password-row").querySelector("a").hidden = adminMode;
  passField.placeholder = adminMode ? "Ingiza password ya ZUNE Account" : copy[lang].passwordPlaceholder;
  adminLoginToggle.textContent = adminMode ? "Rudi kwenye kuingia kwa duka" : "Admin? Ingia kwa email na password ya ZUNE";
  loginButton.querySelector("span").textContent = adminMode ? "INGIA KAMA ADMIN" : copy[lang].login;
});

async function callAuth(payload) {
  const response = await fetch(AUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "apikey": SUPABASE_KEY },
    body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.error || "Ombi halijakamilika.");
  return result;
}

function setLanguage(next) {
  lang = next;
  document.documentElement.lang = next;
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (copy[lang][key]) el.textContent = copy[lang][key];
  });
  passField.placeholder = copy[lang].passwordPlaceholder;
  document.querySelectorAll(".lang-btn").forEach(b => b.classList.toggle("active", b.dataset.lang === next));
  try { localStorage.setItem("zune-seller-language", next); } catch {}
}

document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => setLanguage(b.dataset.lang)));
document.querySelector("#togglePassword").addEventListener("click", () => {
  passField.type = passField.type === "password" ? "text" : "password";
  document.querySelector("#togglePassword").setAttribute("aria-label", passField.type === "password" ? "Onyesha password" : "Ficha password");
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  message.textContent = "";
  const storeName = nameField.value.trim();
  const password = passField.value;
  if (adminMode) {
    const email = String(adminEmailField?.value || "").trim().toLowerCase();
    if (!email || !password) { message.textContent = "Weka email na password ya ZUNE Account."; return; }
    loginButton.disabled = true;
    loginButton.querySelector("span").textContent = "INAINGIA...";
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const { data: profile, error: profileError } = await supabase.from("profiles").select("role,account_status,removed_at").eq("id", data.user.id).maybeSingle();
      if (profileError) throw profileError;
      if (profile?.role !== "admin" || (profile.account_status && profile.account_status !== "active") || profile.removed_at) {
        await supabase.auth.signOut({ scope: "local" });
        throw new Error("Akaunti hii haina ruhusa ya Admin.");
      }
      await verifyOptionalMfa(supabase);
      window.location.assign("./dashboard.html?access=admin");
    } catch (error) {
      message.textContent = error.message || "Imeshindikana kuthibitisha Admin.";
    } finally {
      loginButton.disabled = false;
      loginButton.querySelector("span").textContent = "INGIA KAMA ADMIN";
    }
    return;
  }
  if (!storeName || !password) {
    message.textContent = copy[lang].missing;
    return;
  }
  loginButton.disabled = true;
  loginButton.querySelector("span").textContent = copy[lang].loading;
  try {
    const result = await callAuth({ action: "login", store_name: storeName, password });
    // Clear any previous seller session so a different store cannot reuse stale identity.
    await supabase.auth.signOut({ scope: "local" });
    const { data: sessionData, error } = await supabase.auth.setSession({
      access_token: result.session.access_token,
      refresh_token: result.session.refresh_token
    });
    if (error) throw error;
    if (!sessionData.session) throw new Error("Seller session haikuundwa. Jaribu tena.");
    await verifyOptionalMfa(supabase);
    const [{ data: currentStore, error: storeError }, { data: owner, error: ownerError }] = await Promise.all([
      supabase.rpc("zune_seller_portal_current_store"),
      supabase.rpc("zune_seller_owner_id")
    ]);
    if (storeError) throw new Error("Duka halijathibitishwa: " + storeError.message);
    if (ownerError || !owner) throw new Error("Akaunti ya duka haijaunganishwa na mmiliki: " + (ownerError?.message || "owner missing"));
    const store = Array.isArray(currentStore) ? currentStore[0] : currentStore;
    const normalizeName = value => String(value || "").trim().replace(/\s+/g, " ").toLowerCase();
    if (!store?.store_name || normalizeName(store.store_name) !== normalizeName(storeName)) {
      await supabase.auth.signOut({ scope: "local" });
      throw new Error("Umeingia kwenye session ya duka tofauti. Hakiki jina la duka na ujaribu tena.");
    }
    window.location.assign("./dashboard.html");
  } catch (error) {
    message.textContent = error.message || copy[lang].loginError;
  } finally {
    loginButton.disabled = false;
    loginButton.querySelector("span").textContent = copy[lang].login;
  }
});

try { setLanguage(localStorage.getItem("zune-seller-language") === "en" ? "en" : "sw"); }
catch { setLanguage("sw"); }
