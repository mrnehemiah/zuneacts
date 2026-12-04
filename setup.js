const SUPABASE_URL="https://rpkogiieegqgxqbzwxwo.supabase.co";
const KEY="sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf";
const AUTH=SUPABASE_URL+"/functions/v1/seller-portal-auth";
const params=new URLSearchParams(location.search);
const mode=params.get("mode")==="reset"?"reset":"setup";
const btn=document.querySelector("#continueBtn"),field=document.querySelector("#storeName"),msg=document.querySelector("#message");
const copy={sw:{title:mode==="reset"?"Badilisha Seller Password":"Tengeneza Seller Password",intro:"Tutathibitisha umiliki wa duka kupitia akaunti ya ZUNE iliyosajiliwa.",go:"ENDELEA",missing:"Andika jina la duka kwanza.",loading:"INATUMA UTHIBITISHO...",error:"Hatukuweza kuthibitisha duka. Hakiki jina lake."},en:{title:mode==="reset"?"Reset Seller Password":"Create Seller Password",intro:"We will verify store ownership through the ZUNE account registered to the store owner.",go:"CONTINUE",missing:"Enter your store name first.",loading:"SENDING VERIFICATION...",error:"We could not verify this store. Check its name."}};
let lang="sw";
function setLanguage(next){lang=next;document.documentElement.lang=next;document.querySelector("#pageTitle").textContent=copy[next].title;document.querySelector("#pageIntro").textContent=copy[next].intro;btn.firstChild.textContent=copy[next].go+" ";document.querySelectorAll(".lang-btn").forEach(b=>b.classList.toggle("active",b.dataset.lang===next));try{localStorage.setItem("zune-seller-language",next)}catch{}}
document.querySelectorAll(".lang-btn").forEach(b=>b.addEventListener("click",()=>setLanguage(b.dataset.lang)));
try{setLanguage(localStorage.getItem("zune-seller-language")==="en"?"en":"sw")}catch{setLanguage("sw")}
field.value=params.get("store")||"";
async function requestOtp(){const store=field.value.trim();msg.textContent="";if(!store){msg.textContent=copy[lang].missing;field.focus();return}btn.disabled=true;btn.firstChild.textContent=copy[lang].loading+" ";try{const response=await fetch(AUTH,{method:"POST",headers:{"Content-Type":"application/json",apikey:KEY},body:JSON.stringify({action:mode==="reset"?"request-reset-otp":"request-otp",store_name:store})});const data=await response.json().catch(()=>({}));if(!response.ok||!data.ok)throw new Error(data.error||copy[lang].error);location.replace("./setup-verify.html?mode="+mode+"&store="+encodeURIComponent(store))}catch(error){msg.textContent=error.message||copy[lang].error;btn.disabled=false;btn.firstChild.textContent=copy[lang].go+" "}}
btn.addEventListener("click",requestOtp);
if(field.value.trim())requestOtp();