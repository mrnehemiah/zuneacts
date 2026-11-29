const SUPABASE_URL = "https://rpkogiieegqgxqbzwxwo.supabase.co";
const SUPABASE_KEY = "sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf";
export async function enforceZuneServiceAccess() {
  const lock = (heading, message) => {
    document.documentElement.innerHTML = '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#071d17"><title>Huduma imesitishwa · ZUNE</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:22px;background:radial-gradient(ellipse at 50% 0%,#155b43,#061812 75%);color:#f5f8f6;font-family:Inter,system-ui,sans-serif}.card{width:min(100%,460px);padding:30px 24px;text-align:center;border:1px solid #ffffff25;border-radius:26px;background:linear-gradient(145deg,#ffffff16,#ffffff08);box-shadow:0 24px 70px #0008}.logo{width:54px;height:54px;margin:0 auto 14px;display:grid;place-items:center;border-radius:17px;background:linear-gradient(145deg,#f0d89b,#b98738);color:#163326;font-size:25px;font-weight:1000}.tag{display:inline-block;padding:8px 12px;border:1px solid #d7bd8050;border-radius:30px;color:#f1dca5;font-size:10px;font-weight:900;letter-spacing:1.4px}h1{font-size:clamp(23px,6vw,30px);margin:18px 0 10px}.desc{font-size:14px;line-height:1.8;color:#c3d5ca;margin:0 auto 20px}button{margin-top:18px;min-height:47px;padding:0 24px;border:0;border-radius:13px;background:linear-gradient(135deg,#e9d18f,#bd9147);color:#183326;font-weight:900;font-size:13px}</style></head><body><main class="card"><div class="logo">Z</div><span class="tag">HUDUMA IMESIMAMISHWA</span><h1>'+heading+'</h1><p class="desc">'+message+'</p><p class="desc">Huduma itafunguliwa tena baada ya Admin kuruhusu matumizi.</p><button onclick="location.reload()">↻ Jaribu tena</button></main></body>';
    document.documentElement.style.visibility = "visible";
  };
  document.documentElement.style.visibility = "hidden";
  let accessToken = SUPABASE_KEY;
  for (const storageKey of ["zune-seller-portal-auth","zune-delivery-driver-auth","sb-rpkogiieegqgxqbzwxwo-auth-token"]) {
    try { const s = JSON.parse(localStorage.getItem(storageKey) || "null"); if (s?.access_token) { accessToken = s.access_token; break; } } catch {}
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/zune_system_access_status", {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
      body: "{}", cache: "no-store", signal: controller.signal
    });
    if (!response.ok) throw new Error("status " + response.status);
    const state = await response.json();
    if (typeof state?.seller_dashboard !== "boolean") throw new Error("Missing seller_dashboard flag");
    if (!state.seller_dashboard) {
      lock("Seller Dashboard imesitishwa kwa muda", "Admin amesitisha huduma hii kwa muda. Taarifa zako hazijafutwa.");
      throw new Error("ZUNE seller_dashboard service is disabled.");
    }
    document.documentElement.style.visibility = "visible";
  } catch (error) {
    if (!String(error?.message || "").includes("service is disabled")) {
      lock("Hatuwezi kuthibitisha hali ya huduma", "Kwa usalama, ufikiaji umezuiwa kwa sababu hali ya huduma haikuthibitishwa. Hakikisha intaneti ipo kisha ujaribu tena.");
    }
    throw error;
  } finally { clearTimeout(timeout); }
}
