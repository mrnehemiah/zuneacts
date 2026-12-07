import{createClient}from"https://esm.sh/@supabase/supabase-js@2";
import{getZuneSellerOverview}from"./zune-api-client.js";
const SUPABASE_URL="https://rpkogiieegqgxqbzwxwo.supabase.co",KEY="sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf";
const db=createClient(SUPABASE_URL,KEY,{auth:{storageKey:"sb-rpkogiieegqgxqbzwxwo-auth-token",persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
const $=s=>document.querySelector(s);
async function applySellerDashboardTemplate(){
 try{
  const {data:d,error}=await db.from("zune_template_deployments").select("theme_asset_id").eq("surface","seller_dashboard").eq("is_active",true).maybeSingle();
  if(error)throw error;if(!d?.theme_asset_id)return;
  const {data:a,error:e}=await db.from("zune_theme_assets").select("title,config,status").eq("id",d.theme_asset_id).eq("scope","official").eq("status","published").maybeSingle();
  if(e)throw e;if(!a)return;
  const t=a.config?.admin_manager?.marketplace_theme||{},valid=(v,f)=>/^#[0-9a-f]{6}$/i.test(String(v||""))?v:f,root=document.documentElement;
  const p=valid(t.primary,"#087a55"),accent=valid(t.accent,"#d9b66c"),page=valid(t.page,"#f4f7f5"),surface=valid(t.surface,"#ffffff"),text=valid(t.text,"#17251f"),muted=valid(t.muted,"#74827a"),radius=/^(8|10|12|14|16|18|20|22|24)px$/.test(t.radius)?t.radius:"16px";
  root.style.setProperty("--zune-seller-primary",p);root.style.setProperty("--zune-seller-accent",accent);root.style.setProperty("--zune-seller-page",page);root.style.setProperty("--zune-seller-surface",surface);root.style.setProperty("--zune-seller-text",text);root.style.setProperty("--zune-seller-muted",muted);root.style.setProperty("--zune-seller-radius",radius);
  let style=document.getElementById("zune-seller-template-runtime");if(!style){style=document.createElement("style");style.id="zune-seller-template-runtime";document.head.appendChild(style);}
  style.textContent="body{background:var(--zune-seller-page)!important;color:var(--zune-seller-text)!important}.dashboard-main,.main-content,.app-content{background:var(--zune-seller-page)!important;color:var(--zune-seller-text)!important}.panel,.stat-card,.quick-card,.content-card{background:var(--zune-seller-surface)!important;color:var(--zune-seller-text)!important;border-radius:var(--zune-seller-radius)!important}.stat-card strong,.panel-heading h2,.panel-heading h3{color:var(--zune-seller-primary)!important}.primary-button,.submit-button,.action-primary{background:var(--zune-seller-primary)!important}.bottom-nav{border-color:var(--zune-seller-accent)!important}";
  root.dataset.zuneSellerTemplate=a.title||"custom";
 }catch(err){console.warn("Seller dashboard template not applied",err);}
}
applySellerDashboardTemplate();
try{db.channel("zune-seller-template-live").on("postgres_changes",{event:"*",schema:"public",table:"zune_template_deployments",filter:"surface=eq.seller_dashboard"},applySellerDashboardTemplate).subscribe();}catch(_){}

function showSellerWelcome(storeName){const scene=$("#sellerWelcomeScene");if(!scene)return;try{if(sessionStorage.getItem("zune-seller-welcome-shown")==="1")return;sessionStorage.setItem("zune-seller-welcome-shown","1")}catch{}const title=$("#sellerWelcomeTitle");if(title)title.textContent=lang==="sw"?"Karibu, "+storeName+"!":"Welcome, "+storeName+"!";scene.hidden=false;window.setTimeout(()=>{scene.style.opacity="0";scene.style.transition="opacity .45s ease";window.setTimeout(()=>{scene.hidden=true;scene.style.opacity="";scene.style.transition=""},460)},2100)}
const words={sw:{myStore:"DUKA LANGU",workspace:"WORKSPACE",home:"Business Overview",products:"Bidhaa",orders:"Oda",analytics:"Analytics",customers:"Wateja",manage:"SIMAMIA DUKA",storeDesign:"Muonekano wa duka",marketing:"Marketing",wallet:"Wallet",verification:"Uthibitishaji",more:"Zaidi",logout:"Toka",businessCenter:"SELLER BUSINESS CENTER",hello:"Habari, karibu tena",welcomeSub:"Simamia biashara yako kwa urahisi kutoka sehemu moja.",storeStatus:"Duka lako limeunganishwa",viewStore:"Simamia duka",overview:"MUHTASARI",businessOverview:"Business Overview",liveSummary:"Muhtasari wa biashara",allProducts:"BIDHAA ZOTE",newOrders:"ODA MPYA",todaysSales:"MAUZO YA LEO",registeredCustomers:"Wateja walioweka oda",performance:"UTENDAJI",salesTrend:"Mwenendo wa mauzo",comingData:"Siku 7 zilizopita",recentActivity:"Shughuli za hivi karibuni",noActivity:"Hakuna shughuli mpya",activitySub:"Oda mpya zitaonekana hapa.",shortcuts:"NJIA ZA MKATO",quickActions:"Anza haraka",addProduct:"Ongeza bidhaa",addProductSub:"Weka bidhaa mpya dukani",manageOrders:"Simamia oda",manageOrdersSub:"Fuatilia oda za wateja",allTools:"Huduma zote",allToolsSub:"Fungua Business Tools",homeShort:"Home"},en:{myStore:"MY STORE",workspace:"WORKSPACE",home:"Business Overview",products:"Products",orders:"Orders",analytics:"Analytics",customers:"Customers",manage:"MANAGE STORE",storeDesign:"Store appearance",marketing:"Marketing",wallet:"Wallet",verification:"Verification",more:"More",logout:"Sign out",businessCenter:"SELLER BUSINESS CENTER",hello:"Welcome back",welcomeSub:"Manage your business easily from one place.",storeStatus:"Your store is connected",viewStore:"Manage store",overview:"OVERVIEW",businessOverview:"Business Overview",liveSummary:"Business summary",allProducts:"ALL PRODUCTS",newOrders:"NEW ORDERS",todaysSales:"TODAY'S SALES",registeredCustomers:"Customers who ordered",performance:"PERFORMANCE",salesTrend:"Sales trend",comingData:"Last 7 days",recentActivity:"Recent activity",noActivity:"No recent activity",activitySub:"New orders will appear here.",shortcuts:"SHORTCUTS",quickActions:"Quick actions",addProduct:"Add product",addProductSub:"List a new product",manageOrders:"Manage orders",manageOrdersSub:"Track customer orders",allTools:"All services",allToolsSub:"Open Business Tools",homeShort:"Home"}};
let lang=localStorage.getItem("zune-seller-language")==="en"?"en":"sw";
const t=(a,b)=>lang==="sw"?a:b, money=n=>"TSh "+new Intl.NumberFormat("en-TZ",{maximumFractionDigits:0}).format(Number(n)||0),fmt=n=>new Intl.NumberFormat(lang==="sw"?"sw-TZ":"en-TZ").format(Number(n)||0);
const toast=s=>{const el=$("#toast");if(!el)return;el.textContent=s;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)};
function setLang(next){lang=next;document.documentElement.lang=next;document.querySelectorAll("[data-i18n]").forEach(e=>{const v=words[next][e.dataset.i18n];if(v)e.textContent=v});document.querySelectorAll(".lang-btn").forEach(b=>b.classList.toggle("active",b.dataset.lang===next));localStorage.setItem("zune-seller-language",next)}
document.querySelectorAll(".lang-btn").forEach(b=>b.addEventListener("click",()=>{setLang(b.dataset.lang);renderChart(window.__zuneOrders||[]);renderActivity(window.__zuneOrders||[])}));setLang(lang);
$("#todayLabel").textContent=new Intl.DateTimeFormat(lang==="sw"?"sw-TZ":"en-TZ",{weekday:"short",day:"numeric",month:"short"}).format(new Date());
function renderChart(rows){const host=$("#chartBars");if(!host)return;const now=new Date(),days=Array.from({length:7},(_,i)=>{const d=new Date(now);d.setHours(0,0,0,0);d.setDate(d.getDate()-(6-i));return{date:d,value:0}});rows.filter(o=>o.status==="completed").forEach(o=>{const d=new Date(o.created_at);const key=d.toDateString(),b=days.find(x=>x.date.toDateString()===key);if(b)b.value+=Number(o.total_price||0)});const max=Math.max(1,...days.map(x=>x.value));host.innerHTML='<div class="zune-chart" style="height:190px;display:flex;align-items:end;gap:10px;padding:18px 4px 4px">'+days.map(x=>'<div style="flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:end;align-items:center;gap:7px"><span style="font-size:10px;color:#66756d;white-space:nowrap">'+(x.value?money(x.value):"")+'</span><div title="'+money(x.value)+'" style="width:100%;max-width:34px;height:'+Math.max(3,x.value/max*110)+'px;background:linear-gradient(180deg,#20a17d,#07513f);border-radius:7px 7px 3px 3px"></div><small style="font-size:10px;color:#718079">'+new Intl.DateTimeFormat(lang==="sw"?"sw-TZ":"en-TZ",{weekday:"short"}).format(x.date)+'</small></div>').join("")+'</div><p style="margin:10px 0 0;font-size:12px;color:#718079">'+t("Mauzo yaliyokamilika kwa siku 7 zilizopita","Completed sales over the last 7 days")+'</p>'}
function renderActivity(rows){const host=$(".activity-empty");if(!host)return;const latest=rows.slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,5);if(!latest.length){host.innerHTML='<span>◷</span><strong>'+t("Hakuna shughuli mpya","No recent activity")+'</strong><p>'+t("Oda mpya zitaonekana hapa.","New orders will appear here.")+'</p>';return}host.style.display="block";host.innerHTML=latest.map(o=>'<div style="display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #edf1ed"><div style="min-width:0"><strong style="display:block;font-size:13px">'+(o.recipient_name||t("Mteja","Customer")).replace(/[&<>]/g,"")+'</strong><small style="color:#718079">#'+(o.public_order_id||o.order_number||String(o.id).slice(0,8).toUpperCase())+' · '+t("Oda","Order")+'</small></div><div style="text-align:right;white-space:nowrap"><strong style="font-size:12px">'+money(o.total_price)+'</strong><small style="display:block;color:#718079">'+new Intl.DateTimeFormat(lang==="sw"?"sw-TZ":"en-TZ",{day:"numeric",month:"short"}).format(new Date(o.created_at))+'</small></div></div>').join("")}
function renderAdminWorkspace(m){const host=$(".page-content");if(!host)return;const n=v=>new Intl.NumberFormat("en-TZ").format(Number(v)||0);host.innerHTML='<div class="welcome-row"><div><p class="eyebrow">ZUNE · ADMIN VIEW</p><h1>Seller Workspace Overview</h1><p class="muted">Unaangalia mfumo wa Seller kama Admin. Hujabadilishwa kuwa Seller na hakuna duka linalotumika kwa utambulisho wako.</p></div><span class="date-pill">ADMIN ACCESS</span></div><div class="stats-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;margin:24px 0"><article class="store-banner"><small>Maduka yote</small><h2>'+n(m.stores_total)+'</h2></article><article class="store-banner"><small>Maduka hai</small><h2>'+n(m.stores_active)+'</h2></article><article class="store-banner"><small>Seller hai</small><h2>'+n(m.sellers_active)+'</h2></article><article class="store-banner"><small>Bidhaa</small><h2>'+n(m.products_total)+'</h2></article><article class="store-banner"><small>Oda</small><h2>'+n(m.orders_total)+'</h2></article></div><section class="store-banner"><h2>Admin View · Read-only</h2><p class="muted">Muhtasari huu ni wa ukaguzi. Kwa kuidhinisha maombi, kusimamia maduka, bidhaa, oda na fedha, tumia ZUNE Admin Control Center.</p><a class="btn primary" href="https://mrnehemiah.github.io/admin/">Fungua Admin Control Center ↗</a></section>';const nav=$(".side-nav");if(nav)nav.innerHTML='<span class="nav-caption">ADMIN ACCESS</span><a class="nav-link active" href="dashboard.html">Seller Workspace Overview</a><a class="nav-link" href="https://mrnehemiah.github.io/admin/">ZUNE Admin Control Center ↗</a>';const side=$("#sideStoreName");if(side)side.textContent="Admin View";window.__zuneAdminView=true;}
async function init(){try{const{data:{session},error:authError}=await db.auth.getSession();if(authError||!session){location.replace("./index.html");return}
const{data:profile,error:profileError}=await db.from("profiles").select("role,account_status,removed_at").eq("id",session.user.id).maybeSingle();if(profileError)throw profileError;if(profile?.role==="admin"&&profile.account_status==="active"&&!profile.removed_at){const{error:auditError}=await db.rpc("zune_record_system_access",{p_system_key:"seller",p_access_mode:"admin_view"});if(auditError)throw auditError;const{data:overview,error:overviewError}=await db.rpc("zune_admin_seller_workspace_overview");if(overviewError)throw overviewError;renderAdminWorkspace(overview||{});return;}
const[{data:owner,error:ownerError},{data:storeData,error:storeError}]=await Promise.all([db.rpc("zune_seller_owner_id"),db.rpc("zune_seller_portal_current_store")]);
if(ownerError||!owner){console.error("Seller owner lookup:",ownerError);$("#productCount").textContent="—";$("#storeStatus").textContent=t("Imeshindikana kuthibitisha duka","Could not verify seller store");return} await setupSellerNotifications(owner);
if(storeError)console.warn("Store details:",storeError);const store=Array.isArray(storeData)?storeData[0]:storeData;
const name=store?.store_name||store?.name||"Duka lako la ZUNE";showSellerWelcome(name);$("#storeName").textContent=name;$("#sideStoreName").textContent=name;$("#profileButton").textContent=name.trim().charAt(0).toUpperCase()||"Z";
const verified=String(store?.verification_status||"").toLowerCase()==="verified";const badge=$("#storeVerifiedBadge");if(badge)badge.hidden=!verified;
if(store?.store_status)$("#storeStatus").textContent=store.store_status;
const overview=await getZuneSellerOverview(db);
const metrics=overview||{};
$("#productCount").textContent=fmt(metrics.products||0);
$("#newOrders").textContent=fmt(metrics.pending_orders||0);
$("#todaySales").textContent=money(metrics.today_sales||0);
$("#customerCount").textContent=fmt(metrics.customers||0);
const orders=metrics.orders||[];
window.__zuneOrders=orders;renderChart(orders);renderActivity(orders)}
catch(error){console.error("Business overview:",error);toast(error.message||t("Imeshindikana kupakia muhtasari","Could not load business overview"))}}
$("#logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();location.replace("./index.html")});
$("#profileButton").addEventListener("click",()=>location.href=window.__zuneAdminView?"https://mrnehemiah.github.io/admin/":"seller-settings.html");
const bell=document.querySelector('#notificationsButton');
if(bell)bell.addEventListener("click",()=>location.href="notifications.html");
async function refreshSellerNotificationBadge(ownerId){
 try{const{count,error}=await db.from("notifications").select("id",{count:"exact",head:true}).eq("user_id",ownerId).eq("is_read",false);if(error)throw error;
 let badge=document.getElementById("sellerNotificationCount");if(!badge){badge=document.createElement("span");badge.id="sellerNotificationCount";bell?.appendChild(badge);}
 badge.textContent=count>99?"99+":String(count||0);badge.hidden=!count;
 if(bell){bell.style.position="relative";badge.style.cssText="position:absolute;right:-4px;top:-4px;min-width:17px;height:17px;padding:0 4px;border-radius:99px;background:#e34b45;color:#fff;font:700 10px/17px sans-serif;text-align:center;";}
 }catch(error){console.warn("Seller notification badge:",error.message)}
}
let sellerNotificationChannel=null;
async function setupSellerNotifications(ownerId){await refreshSellerNotificationBadge(ownerId);if(sellerNotificationChannel)db.removeChannel(sellerNotificationChannel);sellerNotificationChannel=db.channel("zune-seller-notifications-badge").on("postgres_changes",{event:"*",schema:"public",table:"notifications",filter:"user_id=eq."+ownerId},()=>refreshSellerNotificationBadge(ownerId)).subscribe();}

init();
async function refreshOverviewMetrics(){
  try{
    const metrics=await getZuneSellerOverview(db);
    const m=metrics||{};
    $("#productCount").textContent=fmt(m.products||0);
    $("#newOrders").textContent=fmt(m.pending_orders||0);
    $("#todaySales").textContent=money(m.today_sales||0);
    $("#customerCount").textContent=fmt(m.customers||0);
    const orders=m.orders||[];
    window.__zuneOrders=orders;
    renderChart(orders);renderActivity(orders);
  }catch(error){console.warn("Live overview refresh:",error)}
}
const overviewChannel=db.channel("zune-seller-overview-live")
  .on("postgres_changes",{event:"*",schema:"public",table:"products"},refreshOverviewMetrics)
  .on("postgres_changes",{event:"*",schema:"public",table:"orders"},refreshOverviewMetrics)
  .subscribe();
setInterval(()=>{if(!document.hidden)refreshOverviewMetrics()},30000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshOverviewMetrics()});