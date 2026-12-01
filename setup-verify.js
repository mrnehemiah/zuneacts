const SUPABASE_URL="https://rpkogiieegqgxqbzwxwo.supabase.co";
const KEY="sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf";
const AUTH=SUPABASE_URL+"/functions/v1/seller-portal-auth";
const params=new URLSearchParams(location.search);
const store=params.get("store")||"";
const mode=params.get("mode")==="reset"?"reset":"setup";
const otp=document.querySelector("#otpCode");
const pin=document.querySelector("#newPassword");
const confirmPin=document.querySelector("#confirmPassword");
const message=document.querySelector("#verifyMessage");
const button=document.querySelector("#saveBtn");
document.querySelector("#storeCaption").textContent=store?"Duka: "+store:"Jina la duka halipo. Rudi hatua ya kwanza.";
otp.addEventListener("input",()=>{otp.value=otp.value.replace(/[^0-9]/g,"").slice(0,8)});
for(const field of [pin,confirmPin])field.addEventListener("input",()=>{field.value=field.value.replace(/[^0-9]/g,"").slice(0,4)});
button.addEventListener("click",async()=>{
 message.textContent="";
 const code=otp.value.trim(),password=pin.value;
 if(!store){message.textContent="Rudi hatua ya kwanza uweke jina la duka.";return}
 if(!/^[0-9]{8}$/.test(code)){message.textContent="Weka OTP yenye tarakimu zote 8.";otp.focus();return}
 if(!/^[0-9]{4}$/.test(password)){message.textContent="PIN lazima iwe na namba nne tu (0–9).";pin.focus();return}
 if(password!==confirmPin.value){message.textContent="PIN ulizoweka hazifanani.";confirmPin.focus();return}
 button.disabled=true;button.textContent="INATHIBITISHA...";
 try{
  const response=await fetch(AUTH,{method:"POST",headers:{"Content-Type":"application/json",apikey:KEY},body:JSON.stringify({action:mode==="reset"?"reset-password":"complete-setup",store_name:store,otp:code,password})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.ok)throw new Error(result.error||"Imeshindikana kuthibitisha OTP.");
  // Credential creation/reset is completed server-side. Do not create a Seller session here.
  location.replace("./index.html?pin=ready");
 }catch(error){
  message.textContent=error.message||"Hitilafu imetokea.";
  message.classList.add("error-message");
  button.disabled=false;button.textContent="THIBITISHA NA HIFADHI";
 }
});
