import { enforceZuneServiceAccess } from "./zune-service-guard.js";
await enforceZuneServiceAccess();
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyOptionalMfa } from "./mfa-optional.js";

const SUPABASE_URL = "https://rpkogiieegqgxqbzwxwo.supabase.co";
const SUPABASE_KEY = "sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storageKey: "sb-rpkogiieegqgxqbzwxwo-auth-token", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});

const copy = {
  sw: { portal:"SELLER PORTAL", welcome:"KARIBU TENA", title:"Ingia kwenye akaunti yako", subtitle:"Tumia email na password ya akaunti yako ya ZUNE kuendelea.", emailLabel:"Email", passwordLabel:"Password", forgot:"Umesahau password?", login:"INGIA", missing:"Weka email na password.", loading:"INATHIBITISHA...", generic:"Imeshindikana kuingia. Hakiki email na password yako." },
  en: { portal:"SELLER PORTAL", welcome:"WELCOME BACK", title:"Sign in to your account", subtitle:"Use your ZUNE account email and password to continue.", emailLabel:"Email", passwordLabel:"Password", forgot:"Forgot password?", login:"SIGN IN", missing:"Enter your email and password.", loading:"SIGNING IN...", generic:"Unable to sign in. Check your email and password." }
};
let lang="sw";
const form=document.querySelector("#loginForm");
const emailField=document.querySelector("#loginEmail");
const passField=document.querySelector("#loginPassword");
const message=document.querySelector("#formMessage");
const loginButton=document.querySelector("#loginButton");

function setLanguage(next){
  lang=next; document.documentElement.lang=next;
  document.querySelectorAll("[data-i18n]").forEach(el=>{const key=el.dataset.i18n;if(copy[next][key])el.textContent=copy[next][key];});
  document.querySelectorAll(".lang-btn").forEach(b=>b.classList.toggle("active",b.dataset.lang===next));
  try{localStorage.setItem("zune-seller-language",next)}catch{}
}
document.querySelectorAll(".lang-btn").forEach(b=>b.addEventListener("click",()=>setLanguage(b.dataset.lang)));
document.querySelector("#togglePassword").addEventListener("click",()=>{
  passField.type=passField.type==="password"?"text":"password";
  document.querySelector("#togglePassword").setAttribute("aria-label",passField.type==="password"?"Onyesha password":"Ficha password");
});

async function activeRole(userId, profile){
  if(profile?.account_status && profile.account_status!=="active") throw new Error("Akaunti yako haijaruhusiwa kuingia kwa sasa.");
  if(profile?.removed_at) throw new Error("Akaunti hii imeondolewa kwenye mfumo.");
  const {data:isAdmin,error:adminError}=await supabase.rpc("zune_is_admin");
  if(!adminError && isAdmin===true) return "admin";
  if(profile?.role==="admin") return "admin";
  const {data:hasVendorRole,error:roleError}=await supabase.rpc("zune_has_role",{p_role:"vendor"});
  if(!roleError && hasVendorRole===true) return "vendor";
  if(profile?.role==="vendor") return "vendor";
  throw new Error(roleError?.message || "Akaunti hii haina ruhusa ya kuingia Seller Portal.");
}

form.addEventListener("submit",async event=>{
  event.preventDefault(); message.textContent="";
  const email=String(emailField.value||"").trim().toLowerCase();
  const password=passField.value;
  if(!email||!password){message.textContent=copy[lang].missing;return;}
  loginButton.disabled=true;loginButton.querySelector("span").textContent=copy[lang].loading;
  try{
    const {data,error}=await supabase.auth.signInWithPassword({email,password});
    if(error) throw error;
    if(!data.user||!data.session) throw new Error("Session haikuundwa. Jaribu tena.");
    await verifyOptionalMfa(supabase);
    const {data:profile,error:profileError}=await supabase.from("profiles").select("role,account_status,removed_at").eq("id",data.user.id).maybeSingle();
    if(profileError) throw profileError;
    const role=await activeRole(data.user.id,profile);
    if(role==="admin"){
      const {error:auditError}=await supabase.rpc("zune_record_system_access",{p_system_key:"seller",p_access_mode:"admin_view"});
      if(auditError) throw auditError;
      window.location.replace("./dashboard.html?access=admin");
      return;
    }
    const [{data:owner,error:ownerError},{data:storeData,error:storeError}]=await Promise.all([
      supabase.rpc("zune_seller_owner_id"),supabase.rpc("zune_seller_portal_current_store")
    ]);
    if(ownerError||!owner) throw new Error("Akaunti hii haijaunganishwa na duka la Seller.");
    if(storeError) throw new Error("Duka halijathibitishwa: "+storeError.message);
    const store=Array.isArray(storeData)?storeData[0]:storeData;
    if(!store?.store_name) throw new Error("Duka la akaunti hii halijapatikana.");
    window.location.replace("./dashboard.html");
  }catch(error){
    if(error?.message?.toLowerCase().includes("seller portal")) await supabase.auth.signOut({scope:"local"});
    message.textContent=error.message||copy[lang].generic;
  }finally{
    loginButton.disabled=false;loginButton.querySelector("span").textContent=copy[lang].login;
  }
});
try{setLanguage(localStorage.getItem("zune-seller-language")==="en"?"en":"sw")}catch{setLanguage("sw")}
