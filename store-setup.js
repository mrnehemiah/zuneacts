import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/+esm";

const SUPABASE_URL = "https://rpkogiieegqgxqbzwxwo.supabase.co";
const SUPABASE_KEY = "sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storageKey: "sb-rpkogiieegqgxqbzwxwo-auth-token", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});
const root = document.querySelector("#setupRoot");
const language = (() => { try { return localStorage.getItem("zune-seller-language") === "en" ? "en" : "sw"; } catch { return "sw"; } })();
const tr = (sw, en) => language === "sw" ? sw : en;
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const row = data => Array.isArray(data) ? data[0] : data;
const message = (text, type = "error") => {
  root.querySelector("#setupMessage")?.classList.toggle("success", type === "success");
  const el = root.querySelector("#setupMessage");
  if (el) el.textContent = text;
};
function renderGate(title, body, actions = "", kind = "") {
  root.innerHTML = '<p class="setup-kicker">ZUNE SELLER ONBOARDING</p><h1>' + esc(title) + '</h1><div class="setup-status ' + kind + '"><strong>' + esc(title) + '</strong>' + esc(body) + '</div><div class="setup-actions">' + actions + '</div>';
}
function renderForm(context) {
  const storeName = context.application_store_name || "";
  root.innerHTML = `
    <p class="setup-kicker">HATUA YA 1 · CREATE YOUR STORE</p>
    <h1>${tr("Tengeneza duka lako","Create your store")}</h1>
    <p class="setup-intro">${tr("Maombi yako yameidhinishwa. Jina la duka uliloweka kwenye maombi limejazwa hapa. Kamilisha taarifa za duka lako ili kuweka PIN ya kuingia.","Your seller application is approved. The store name from your application has been prefilled. Complete your store details to set your store PIN.")}</p>
    <form id="storeSetupForm" novalidate>
      <h2 class="setup-section">${tr("Utambulisho wa duka","Store identity")}</h2>
      <div class="setup-grid">
        <div class="setup-field full"><label for="storeName">${tr("Jina la duka *","Store name *")}</label><input id="storeName" name="store_name" maxlength="120" required readonly value="${esc(storeName)}"></div>
        <div class="setup-field"><label for="category">${tr("Aina ya biashara","Business category")}</label><input id="category" name="category" maxlength="100" value="${esc(context.category || "")}"></div>
        <div class="setup-field"><label for="phone">${tr("Simu ya biashara","Business phone")}</label><input id="phone" name="phone" type="tel" maxlength="30" value="${esc(context.phone || "")}"></div>
        <div class="setup-field"><label for="region">${tr("Mkoa","Region")}</label><input id="region" name="region" maxlength="100" value="${esc(context.region || "")}"></div>
        <div class="setup-field"><label for="district">${tr("Wilaya","District")}</label><input id="district" name="district" maxlength="100" value="${esc(context.district || "")}"></div>
        <div class="setup-field full"><label for="address">${tr("Anwani ya duka","Store address")}</label><textarea id="address" name="address" maxlength="500">${esc(context.address || "")}</textarea></div>
        <div class="setup-field full"><label for="description">${tr("Maelezo mafupi ya duka","Short store description")}</label><textarea id="description" name="description" maxlength="1200" placeholder="${tr("Eleza bidhaa au huduma unazouza...","Describe the products or services you offer...")}"></textarea></div>
        <div class="setup-field"><label for="email">${tr("Email ya biashara (hiari)","Business email (optional)")}</label><input id="email" name="email" type="email" maxlength="254" placeholder="store@example.com"></div>
        <div class="setup-field"><label for="website">${tr("Tovuti (hiari)","Website (optional)")}</label><input id="website" name="website" type="url" maxlength="300" placeholder="https://"></div>
      </div>
      <div class="setup-hint">${tr("Store ID itatengenezwa na mfumo. Duka litaanza na hali ya Unverified; uthibitishaji wa duka ni hatua tofauti na Verified Account. Nembo na picha ya jalada unaweza kuongeza baada ya kuunda duka.","Your Store ID will be generated automatically. The store starts as Unverified; store verification is separate from Verified Account. You can add the logo and cover image after creating the store.")}</div>
      <button class="setup-submit" id="createStoreButton" type="submit">${tr("THIBITISHA NA TENGENEZA DUKA","CONFIRM & CREATE STORE")}</button>
      <p class="setup-message" id="setupMessage" role="status" aria-live="polite"></p>
    </form>`;
  root.querySelector("#storeSetupForm").addEventListener("submit", createStore);
}
async function createStore(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("#createStoreButton");
  const values = Object.fromEntries(new FormData(form).entries());
  values.store_name = String(values.store_name || "").trim();
  if (values.store_name.length < 2 || values.store_name.length > 120) {
    message(tr("Jina la duka liwe na herufi 2 hadi 120.","Store name must be between 2 and 120 characters."));
    form.querySelector("#storeName").focus();
    return;
  }
  if (values.website && !/^https?:\/\//i.test(values.website)) {
    message(tr("Tovuti lazima ianze na https:// au http://.","Website must start with https:// or http://."));
    form.querySelector("#website").focus();
    return;
  }
  button.disabled = true;
  button.textContent = tr("INATENGENEZA DUKA...","CREATING STORE...");
  try {
    const { data, error } = await supabase.rpc("zune_seller_portal_create_store", {
      p_store_name: values.store_name,
      p_category: String(values.category || "").trim() || null,
      p_phone: String(values.phone || "").trim() || null,
      p_region: String(values.region || "").trim() || null,
      p_district: String(values.district || "").trim() || null,
      p_address: String(values.address || "").trim() || null,
      p_description: String(values.description || "").trim() || null,
      p_email: String(values.email || "").trim() || null,
      p_website: String(values.website || "").trim() || null
    });
    if (error) throw error;
    const created = row(data);
    if (!created?.store_id) throw new Error(tr("Duka halikuundwa. Jaribu tena.","The store was not created. Please try again."));
    await supabase.auth.signOut({ scope: "local" });\n    location.replace("./setup.html?store=" + encodeURIComponent(created.store_name));\n    return;
  } catch (error) {
    console.error("ZUNE store creation:", error);
    const text = String(error?.message || "");
    if (/STORE_ALREADY_EXISTS|duplicate key|unique constraint/i.test(text)) {
      await supabase.auth.signOut({ scope: "local" });\n      location.replace("./index.html");
      return;
    }
    message(text || tr("Imeshindikana kutengeneza duka. Hakiki taarifa zako kisha ujaribu tena.","Could not create your store. Check your details and try again."));
    button.disabled = false;
    button.textContent = tr("THIBITISHA NA TENGENEZA DUKA","CONFIRM & CREATE STORE");
  }
}
async function init() {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    location.replace("./index.html");
    return;
  }
  const { data, error } = await supabase.rpc("zune_seller_portal_store_setup_context");
  if (error) throw error;
  const context = row(data);
  if (!context) throw new Error(tr("Taarifa za Seller hazijapatikana. Hakikisha maombi yako yameidhinishwa.","Seller details were not found. Make sure your application is approved."));
  if (context.store_exists) {
    location.replace("./dashboard.html");
    return;
  }
  if (String(context.application_status || "").toLowerCase() !== "approved") {
    const status = String(context.application_status || "pending").toLowerCase();
    renderGate(tr("Maombi bado hayajaidhinishwa","Application not approved yet"),
      tr("Hali ya maombi yako ni: ","Your application status is: ") + status + tr(". Unaweza kutengeneza duka baada ya Admin kuidhinisha maombi yako.",". You can create your store after Admin approves your application."),
      '<a class="setup-link" href="https://mrnehemiah.github.io/Z-marketing-/seller-application.html">' + tr("Angalia maombi yangu","View my application") + '</a>', "pending");
    return;
  }
  renderForm(context);
}
init().catch(error => {
  console.error("ZUNE store setup page:", error);
  renderGate(tr("Imeshindikana kupakia hatua hii","Could not load this step"),
    error?.message || tr("Tafadhali jaribu tena au wasiliana na support.","Please try again or contact support."),
    '<a class="setup-link" href="./index.html">' + tr("Rudi Login","Back to login") + '</a>', "warning");
});
