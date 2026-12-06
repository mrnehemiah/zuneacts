import{boot,$,tr}from"./store-tools-core.js";
let ctx=null,products=[],activeProduct=null,busy=false;
const money=n=>"TSh "+Number(n||0).toLocaleString("en-US",{maximumFractionDigits:0});
const stockState=n=>Number(n)<=0?"out":Number(n)<=5?"low":"healthy";
const el=id=>$("#"+id);
function showMessage(sw,en,error=false){const node=el("message");node.textContent=tr(sw,en);node.classList.add("show");node.style.background=error?"#fff0ed":"#eaf5ed";node.style.color=error?"#a13c32":"#176b49"}
function escapeText(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function render(){
 const query=el("search").value.trim().toLowerCase(),filter=el("stockFilter").value;
 const list=products.filter(p=>{const state=stockState(p.stock_quantity);return(!query||[p.title,p.category,p.id].join(" ").toLowerCase().includes(query))&&(filter==="all"||filter===state)});
 const body=el("inventoryRows");body.replaceChildren();
 el("resultCount").textContent=tr(list.length+" kati ya "+products.length+" bidhaa","Showing "+list.length+" of "+products.length+" products");
 if(!list.length){const row=document.createElement("tr"),cell=document.createElement("td");cell.colSpan=6;cell.textContent=tr("Hakuna bidhaa zinazolingana na kichujio hiki.","No products match this filter.");row.append(cell);body.append(row);return}
 list.forEach(p=>{
  const row=document.createElement("tr"),name=document.createElement("td"),cell=document.createElement("div");cell.className="product-cell";
  const image=document.createElement(p.image_url?"img":"span");image.className="product-thumb"+(p.image_url?"":" placeholder");if(p.image_url){image.src=p.image_url;image.alt="";image.loading="lazy"}else image.textContent="▦";
  const details=document.createElement("div"),strong=document.createElement("strong"),small=document.createElement("small");strong.textContent=p.title||tr("Bidhaa bila jina","Untitled product");small.textContent=p.category||"—";details.append(strong,small);cell.append(image,details);name.append(cell);row.append(name);
  for(const value of [money(p.price),Number(p.stock_quantity||0).toLocaleString(),money(Number(p.price||0)*Number(p.stock_quantity||0))]){const td=document.createElement("td");td.textContent=value;row.append(td)}
  const status=document.createElement("td"),pill=document.createElement("span"),state=stockState(p.stock_quantity);pill.className="stock-pill "+state;pill.textContent=state==="out"?tr("Imeisha","Out of stock"):state==="low"?tr("Stock ndogo","Low stock"):tr("Iko sawa","Healthy");status.append(pill);row.append(status);
  const action=document.createElement("td"),button=document.createElement("button");button.type="button";button.className="table-action";button.dataset.adjust=p.id;button.textContent=tr("Rekebisha stock","Adjust stock");action.append(button);row.append(action);body.append(row);
 });
}
function updateMetrics(){
 const units=products.reduce((n,p)=>n+Math.max(0,Number(p.stock_quantity)||0),0),low=products.filter(p=>Number(p.stock_quantity)>0&&Number(p.stock_quantity)<=5).length,out=products.filter(p=>Number(p.stock_quantity)<=0).length,value=products.reduce((n,p)=>n+Math.max(0,Number(p.price)||0)*Math.max(0,Number(p.stock_quantity)||0),0);
 el("totalProducts").textContent=products.length.toLocaleString();el("totalUnits").textContent=units.toLocaleString();el("stockValue").textContent=money(value);el("lowStock").textContent=low.toLocaleString();el("outOfStock").textContent=out.toLocaleString();
 const lowNames=products.filter(p=>Number(p.stock_quantity)<=5).slice(0,3).map(p=>p.title).filter(Boolean);
 el("insightText").textContent=lowNames.length?tr("Bidhaa zinazohitaji uangalizi: "+lowNames.join(", ")+".","Products needing attention: "+lowNames.join(", ")+"."):tr("Hakuna bidhaa zenye stock ndogo kwa sasa.","No low-stock products at the moment.");
}
async function load(){
 const button=el("refresh");button.disabled=true;button.textContent="…";
 try{
  const pageSize=1000;let from=0,all=[];for(let page=0;page<50;page++){const{data,error}=await ctx.supabase.from("products").select("id,title,category,price,stock_quantity,image_url,moderation_status,published_at,removed_at,seller_archived_at,created_at").eq("vendor_id",ctx.store.owner_id).is("removed_at",null).is("seller_archived_at",null).order("created_at",{ascending:false}).range(from,from+pageSize-1);if(error)throw error;all=all.concat(data||[]);if(!data||data.length<pageSize)break;from+=pageSize}products=all;updateMetrics();render();
 }catch(error){console.error("[ZUNE inventory]",error);showMessage("Imeshindikana kupakia inventory. Hakikisha akaunti ina ruhusa ya kuona stock ya duka lako.","Could not load inventory. Check seller access to store stock.",true);el("inventoryRows").replaceChildren()}
 finally{button.disabled=false;button.textContent="↻"}
}
function openAdjust(id){
 activeProduct=products.find(p=>String(p.id)===String(id));if(!activeProduct)return;
 el("modalProductName").textContent=activeProduct.title||tr("Bidhaa bila jina","Untitled product");el("currentStock").textContent=Number(activeProduct.stock_quantity||0).toLocaleString();el("adjustmentType").value="add";el("adjustmentQty").value="";el("adjustmentReason").value="";el("stockModal").hidden=false;el("adjustmentQty").focus();
}
function closeAdjust(){el("stockModal").hidden=true;activeProduct=null}
async function saveAdjust(event){
 event.preventDefault();if(busy||!activeProduct)return;
 const amount=Number(el("adjustmentQty").value),type=el("adjustmentType").value,current=Number(activeProduct.stock_quantity)||0;
 if(!Number.isSafeInteger(amount)||amount<0){showMessage("Weka idadi sahihi ya vipande.","Enter a valid whole-number quantity.",true);return}
 const next=type==="add"?current+amount:type==="remove"?current-amount:amount;
 if(!Number.isSafeInteger(next)||next<0){showMessage("Stock haiwezi kuwa chini ya sifuri.","Stock cannot be below zero.",true);return}
 if(next===current){closeAdjust();return}
 busy=true;const button=el("saveAdjustment");button.disabled=true;button.textContent=tr("Inahifadhi…","Saving…");
 try{
  const{data,error}=await ctx.supabase.from("products").update({stock_quantity:next}).eq("id",activeProduct.id).eq("vendor_id",ctx.store.owner_id).eq("stock_quantity",current).select("id,stock_quantity").maybeSingle();
  if(error)throw error;if(!data)throw new Error(tr("Stock imebadilika kwenye kifaa kingine. Refresh kisha jaribu tena.","Stock changed elsewhere. Refresh and try again."));
  const name=activeProduct.title;products=products.map(p=>p.id===data.id?{...p,stock_quantity:data.stock_quantity}:p);closeAdjust();updateMetrics();render();showMessage("Stock ya "+name+" imesasishwa.","Stock for "+name+" has been updated.");
 }catch(error){console.error("[ZUNE stock adjustment]",error);showMessage("Imeshindikana kuhifadhi stock: "+(error.message||error),"Could not save stock: "+(error.message||error),true)}
 finally{busy=false;button.disabled=false;button.textContent=tr("Hifadhi mabadiliko","Save changes")}
}
function exportCsv(){const rows=[["Product ID","Product","Category","Price TZS","Stock quantity","Stock value TZS","Stock status"],...products.map(p=>[p.id,p.title,p.category,p.price,p.stock_quantity,Number(p.price||0)*Number(p.stock_quantity||0),stockState(p.stock_quantity)])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n"),blob=new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="zune-inventory.csv";document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url)}
async function init(){try{ctx=await boot();el("search").addEventListener("input",render);el("stockFilter").addEventListener("change",render);el("refresh").addEventListener("click",load);el("export").addEventListener("click",exportCsv);el("inventoryRows").addEventListener("click",e=>{const button=e.target.closest("[data-adjust]");if(button)openAdjust(button.dataset.adjust)});el("stockForm").addEventListener("submit",saveAdjust);el("closeModal").addEventListener("click",closeAdjust);el("cancelAdjustment").addEventListener("click",closeAdjust);el("stockModal").addEventListener("click",e=>{if(e.target===el("stockModal"))closeAdjust()});await load()}catch(error){console.error(error);showMessage(error.message||"Imeshindikana kufungua Inventory.","Could not open Inventory.",true)}}
init();