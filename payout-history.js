import{boot,$}from"./store-tools-core.js?v=20261206-auth-consistency-v2";
const money=n=>"TSh "+Number(n||0).toLocaleString("en-US",{maximumFractionDigits:2});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const status={available:"Inapatikana",reserved:"Imetengwa kwa payout",paid:"Imelipwa",reversed:"Imebatilishwa"};
const requestStatus={pending:"Inasubiri ukaguzi",under_review:"Inakaguliwa",approved:"Imeidhinishwa",paid:"Imelipwa",rejected:"Imekataliwa"};
const network={mpesa:"M-Pesa",airtel_money:"Airtel Money",mixx_by_yas:"Mixx by Yas",halopesa:"HaloPesa"};
let ctx=null,ledgerRows=[],verifiedMethods=[];
function notice(message,ok=false){const el=$("#payoutMessage");el.textContent=message;el.className="payout-message show "+(ok?"ok":"err")}
function emptyTable(id,cols,message){$(id).innerHTML='<div class="empty">'+esc(message)+'</div>'}
function renderMethods(){
 const select=$("#payoutMethodSelect"),hint=$("#payoutMethodHint");
 select.replaceChildren();
 const first=document.createElement("option");first.value="";first.textContent="Chagua akaunti ya kupokea";select.append(first);
 verifiedMethods.forEach(m=>{const o=document.createElement("option");o.value=m.id;o.textContent=(network[m.network_code]||m.network_code)+" · "+m.account_name+" · "+m.phone_number;select.append(o)});
 const available=ledgerRows.filter(r=>r.status==="available"&&r.currency==="TZS").reduce((n,r)=>n+Number(r.net_amount||0),0);
 $("#requestPayoutButton").disabled=available<=0||verifiedMethods.length===0;
 hint.textContent=verifiedMethods.length?"Akaunti zilizothibitishwa: "+verifiedMethods.length+". Ombi litajumuisha mapato yote ya TZS yaliyo available.":"Huna akaunti iliyothibitishwa bado. Ongeza namba kwenye Malipo yangu na subiri Admin aihakiki.";
}
function renderRequests(rows){
 const host=$("#payoutRequests");
 if(!rows.length){emptyTable("#payoutRequests",0,"Bado hujatuma ombi la payout.");return}
 host.innerHTML='<table><thead><tr><th>Tarehe</th><th>Njia</th><th>Akaunti</th><th>Kiasi</th><th>Hali</th><th>Reference</th></tr></thead><tbody>'+
 rows.map(r=>'<tr><td>'+esc(new Date(r.requested_at).toLocaleString("sw-TZ"))+'</td><td>'+esc(network[r.payout_method_code]||r.payout_method_code)+'</td><td>'+esc(r.payout_account_reference)+'</td><td>'+money(r.amount)+'</td><td><span class="finance-status">'+esc(requestStatus[r.status]||r.status)+'</span></td><td>'+esc(r.payout_reference||"—")+'</td></tr>').join("")+
 '</tbody></table>';
}
async function load(){
 const [ledger,methods,requests]=await Promise.all([
  ctx.supabase.from("zune_seller_earnings_ledger").select("id,order_id,gross_amount,commission_rate,commission_amount,net_amount,currency,status,created_at").eq("seller_id",ctx.store.owner_id).order("created_at",{ascending:false}).limit(500),
  ctx.supabase.from("zune_seller_payout_methods").select("id,network_code,account_name,phone_number,is_primary,verification_status").eq("seller_id",ctx.store.owner_id).order("is_primary",{ascending:false}),
  ctx.supabase.from("zune_seller_payout_requests").select("id,amount,currency,status,payout_method_code,payout_account_reference,payout_reference,requested_at,paid_at,admin_reason").eq("seller_id",ctx.store.owner_id).order("requested_at",{ascending:false}).limit(100)
 ]);
 if(ledger.error)throw ledger.error;if(methods.error)throw methods.error;if(requests.error)throw requests.error;
 ledgerRows=ledger.data||[];verifiedMethods=(methods.data||[]).filter(m=>m.verification_status==="verified");
 const sum=(rows,key)=>rows.reduce((n,r)=>n+Number(r[key]||0),0);
 $("#gross").textContent=money(sum(ledgerRows,"gross_amount"));
 $("#commission").textContent=money(sum(ledgerRows,"commission_amount"));
 $("#net").textContent=money(sum(ledgerRows,"net_amount"));
 $("#available").textContent=money(ledgerRows.filter(r=>r.status==="available"&&r.currency==="TZS").reduce((n,r)=>n+Number(r.net_amount||0),0));
 $("#reserved").textContent=money(ledgerRows.filter(r=>r.status==="reserved"&&r.currency==="TZS").reduce((n,r)=>n+Number(r.net_amount||0),0));
 renderMethods();renderRequests(requests.data||[]);
 if(!ledgerRows.length){emptyTable("#history",0,"Bado hakuna mauzo yaliyokamilika yenye mgao wa mapato.");return}
 $("#history").innerHTML='<table><thead><tr><th>Tarehe</th><th>Oda</th><th>Mauzo ghafi</th><th>Commission</th><th>Net yako</th><th>Hali</th></tr></thead><tbody>'+
 ledgerRows.map(r=>'<tr><td>'+esc(new Date(r.created_at).toLocaleString("sw-TZ"))+'</td><td>'+esc(String(r.order_id).slice(0,8).toUpperCase())+'</td><td>'+money(r.gross_amount)+'</td><td>'+money(r.commission_amount)+' <small>('+Number(r.commission_rate*100).toFixed(2)+'%)</small></td><td><strong>'+money(r.net_amount)+'</strong></td><td><span class="finance-status">'+esc(status[r.status]||r.status)+'</span></td></tr>').join("")+
 '</tbody></table>';
}
async function requestPayout(e){
 e.preventDefault();
 const methodId=$("#payoutMethodSelect").value,button=$("#requestPayoutButton");
 if(!methodId){notice("Chagua akaunti iliyothibitishwa na Admin.");return}
 if(!verifiedMethods.some(m=>m.id===methodId)){notice("Akaunti hii haijathibitishwa. Chagua akaunti iliyothibitishwa.");return}
 button.disabled=true;button.textContent="Inatuma ombi...";
 try{
  const idempotencyKey=crypto.randomUUID();
  const {data,error}=await ctx.supabase.rpc("zune_seller_request_payout",{p_payout_method_id:methodId,p_idempotency_key:idempotencyKey});
  if(error)throw error;
  if(data?.success!==true)throw new Error(data?.message||"Ombi halijakubaliwa.");
  notice("Ombi limetumwa. Kiasi: "+money(data.amount)+". Hali: Inasubiri ukaguzi wa Admin.",true);
  await load();
 }catch(error){console.error(error);notice(error.message||"Imeshindikana kutuma ombi la payout.")}
 finally{button.textContent="Omba kulipwa";renderMethods()}
}
async function init(){
 try{ctx=await boot();$("#requestPayoutForm").addEventListener("submit",requestPayout);await load()}
 catch(e){console.error(e);emptyTable("#history",0,"Imeshindikana kupakia historia: "+(e.message||""));emptyTable("#payoutRequests",0,"Maombi hayajapatikana.");notice(e.message||"Payout history haikuweza kufunguka.")}
}
init();
