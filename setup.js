import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const SUPABASE_URL="https://rpkogiieegqgxqbzwxwo.supabase.co";
const KEY="sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf";
const AUTH=SUPABASE_URL+"/functions/v1/seller-portal-auth";
const params=new URLSearchParams(location.search);
const mode=params.get("mode")==="reset"?"reset":"setup";
const btn=document.querySelector("#continueBtn");
const field=document.querySelector("#storeName");
const msg=document.querySelector("#message");
const copy={
 sw:{title:mode==="reset"?"Weka upya PIN ya duka":"Tengeneza PIN ya duka",intro:"Andika jina la duka lako ili tutume OTP kwenye email ya akaunti iliyotumika kuomba Seller.",go:"ENDELEA",missing:"Andika jina la duka kwanza.",loading:"TUNATUMA OTP...",error:"Hatukuweza kutuma OTP. Hakiki jina la duka."},
 en:{title:mode==="reset"?"Reset store PIN":"Create store PIN",intro:"Enter your store name so we can send an OTP to the email used for your Seller application.",go:"CONTINUE",missing:"Enter your store name first.",loading:"SENDING OTP...",error:"We could not send the OTP. Check the store name."}
};
let lang="sw";
function language(next){lang=next;document.documentElement.lang=next;document.querySelector("#pageTitle").textContent=copy[next].title;document.querySelector("#pageIntro").textContent=copy[next].intro;btn.firstChild.textContent=copy[next].go+" ";document.querySelectorAll(".lang-btn").forEach(b=>b.classList.toggle("active",b.dataset.lang===next));try{localStorage.setItem("zune-seller-language",next)}catch{}}
document.querySelectorAll(".lang-btn").forEach(b=>b.addEventListener("click",()=>language(b.dataset.lang)));
try{language(localStorage.getItem("zune-seller-language")==="en"?"en":"sw")}catch{language("sw")}
field.value=params.get("store")||"";
async function requestOtp(){const store=field.value.trim();msg.textContent="";if(!store){msg.textContent=copy[lang].missing;field.focus();return}btn.disabled=true;btn.firstChild.textContent=copy[lang].loading+" ";try{const r=await fetch(AUTH,{method:"POST",headers:{"Content-Type":"application/json",apikey:KEY},body:JSON.stringify({action:mode==="reset"?"request-reset-otp":"request-otp",store_name:store})});const data=await r.json().catch(()=>({}));if(!r.ok||!data.ok)throw new Error(data.error||copy[lang].error);document.querySelector("#waveScreen").classList.add("active");await new Promise(resolve=>setTimeout(resolve,900));location.replace("./setup-verify.html?mode="+mode+"&store="+encodeURIComponent(store))}catch(error){msg.textContent=error.message||copy[lang].error;btn.disabled=false;btn.firstChild.textContent=copy[lang].go+" "}}
btn.addEventListener("click",requestOtp);
if(field.value.trim())requestOtp();
