// Android 專用：返回鍵、App 內更新；更新被手機擋住時才依品牌顯示教學
{
const $ = id => document.getElementById(id);
const P = window.Capacitor?.Plugins || {};
const native = !!window.Capacitor?.isNativePlatform?.();
const ME = "搶救台服最後工程師";

// 各品牌開放步驟。選單位置會因系統版本不同，所以都教「在設定裡搜尋」
const BRANDS = {
  xiaomi: { name: "小米／紅米／POCO", steps: [
    "到「設定」，在上方搜尋「純淨模式」→ 關閉（安裝完可以再打開）。",
    "安裝畫面若要求等待倒數或勾選「我已了解風險」，等倒數結束再按「繼續安裝」。",
  ]},
  samsung: { name: "三星", steps: [
    "到「設定」搜尋「自動封鎖程式」（Auto Blocker）→ 暫時關閉。",
  ]},
  oppo: { name: "OPPO／realme／一加", steps: [
    "若出現安全檢查畫面，選「仍要安裝」或「忽略並安裝」。",
  ]},
  vivo: { name: "vivo", steps: [
    "若跳出「安全安裝」檢查，選「繼續安裝」。",
  ]},
  other: { name: "Android 手機", steps: [] },
};
const PERM = `按下方「前往設定」→ 打開「允許來自這個來源的應用程式」→ 返回這裡，會自動繼續更新。`;
const PLAY = "如果 Google Play 安全防護跳出警告，按「更多詳細資料」→「仍要安裝」。";
function brandOf(m) {
  m = (m || "").toLowerCase();
  if (/xiaomi|redmi|poco/.test(m)) return "xiaomi";
  if (/samsung/.test(m)) return "samsung";
  if (/oppo|realme|oneplus/.test(m)) return "oppo";
  if (/vivo|iqoo/.test(m)) return "vivo";
  return "other";
}

// needPerm：被擋在「安裝未知應用程式」權限（可直接跳設定頁）
async function showHelp(needPerm) {
  let manu = "";
  try { manu = (await P.Device?.getInfo())?.manufacturer || ""; } catch {}
  const b = BRANDS[brandOf(manu)];
  $("helpTitle").textContent = "更新被手機擋住了";
  $("helpBrand").textContent = `你的手機：${b.name}${manu ? `（${manu}）` : ""}`;
  const ol = $("helpSteps");
  ol.textContent = "";
  for (const t of [...(needPerm ? [PERM] : []), ...b.steps, PLAY]) {
    const li = document.createElement("li"); li.textContent = t; ol.appendChild(li);
  }
  $("helpGo").hidden = !needPerm;
  $("help").hidden = false;
}
$("helpOk").onclick = () => { $("help").hidden = true; };
$("helpGo").onclick = () => P.ApkUpdater?.openInstallSettings();

// ---- App 內更新 ----
let pending = null;          // 等使用者從設定頁回來後繼續的更新
let triedVersion = null;     // 已經叫出安裝畫面的版本（回來還是舊版 = 沒裝成功）
const dl = id => `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`;

function updBox(title, text, buttons) {
  $("updTitle").textContent = title;
  $("updText").textContent = text;
  const row = $("updBtns"); row.textContent = "";
  for (const [label, fn, main] of buttons) {
    const b = document.createElement("button");
    b.className = "btn" + (main ? " main" : ""); b.textContent = label; b.onclick = fn;
    row.appendChild(b);
  }
  $("upd").hidden = false;
}
const closeUpd = () => { $("upd").hidden = true; };

async function install(info) {
  const perm = await P.ApkUpdater.canInstall();
  if (!perm.allowed) { pending = info; closeUpd(); showHelp(true); return; }
  pending = null;
  $("help").hidden = true;
  updBox(`下載新版 ${info.versionName}`, "下載中…", []);
  const h = await P.ApkUpdater.addListener("progress", p => {
    $("updText").textContent = p.total > 0
      ? `下載中… ${Math.round(p.received / p.total * 100)}%`
      : `下載中… ${(p.received / 1e6).toFixed(1)} MB`;
  });
  try {
    await P.ApkUpdater.downloadAndInstall({ url: dl(info.apkId) });
    triedVersion = info;
    closeUpd();
  } catch (e) {
    updBox("更新失敗", `${e.message || e}\n請確認網路後再試一次。`, [["關閉", closeUpd], ["再試一次", () => install(info), true]]);
  } finally { h.remove(); }
}

async function checkUpdate() {
  const url = window.UPDATE_VERSION_ID;
  if (!native || !url || !P.ApkUpdater) return;
  try {
    const cur = +(await P.App.getInfo()).build;
    const info = JSON.parse((await P.ApkUpdater.fetchText({ url: dl(url) })).text);
    if (!(+info.versionCode > cur)) return;
    updBox(`有新版 ${info.versionName}`, info.notes || "圖面或功能有更新。",
      [["稍後", closeUpd], ["立即更新", () => install(info), true]]);
  } catch { /* 沒網路就算了，下次開啟再檢查 */ }
}

// 從設定頁或安裝畫面回到 App
P.App?.addListener("resume", async () => {
  if (pending) {
    if ((await P.ApkUpdater.canInstall()).allowed) install(pending);
    return;
  }
  if (triedVersion) {
    const cur = +(await P.App.getInfo()).build;
    if (cur < +triedVersion.versionCode) {        // 回來還是舊版：安裝被擋或取消
      const info = triedVersion; triedVersion = null;
      updBox("新版沒有裝成功", "可能被手機的安全設定擋住了。",
        [["看教學", () => { closeUpd(); showHelp(false); }], ["再裝一次", () => install(info), true]]);
    }
  }
});

// 返回鍵：對話框、目錄、量距離、設備清單 → 先關掉；看圖中 → 回工地清單；在工地清單 → 離開 App
P.App?.addListener("backButton", () => {
  if (!$("help").hidden) $("helpOk").click();
  else if (!$("upd").hidden) closeUpd();
  else if (!$("modeMenu").hidden) $("modeMenu").click();                                            // 先關顯示內容選單
  else if ($("home").hidden && !$("toc").hidden && !$("tocClose").hidden) $("tocClose").click();   // 先關目錄
  else if ($("home").hidden && !$("measBar").hidden) $("measEnd").click();                          // 再結束量距離
  else if ($("home").hidden && window.qtyBack?.()) ;                                                // 設備清單、長條圖 → 上一個畫面
  else if ($("home").hidden) $("back").click();
  else P.App.exitApp();
});

// 首頁最下方顯示版本
(async () => {
  try { $("ver").textContent = `v${(await P.App.getInfo()).version}`; }
  catch { $("ver").textContent = window.WEB_VERSION ? `v${window.WEB_VERSION} 網頁版` : "預覽"; }
})();

// iPhone Safari 不理會 user-scalable=no：雙指縮放只給圖用，不要整頁放大
for (const ev of ["gesturestart", "gesturechange"]) document.addEventListener(ev, e => e.preventDefault());
document.addEventListener("dblclick", e => e.preventDefault(), { passive: false });

// 網頁版登入（Cloudflare Access）：有網路但登入過期 → 清掉存在裝置裡的圖，回登入頁
// 沒網路時不檢查，存過的圖照常看
if (!native && window.WEB_VERSION) {
  if (new URLSearchParams(location.search).has("login")) history.replaceState(null, "", location.pathname);
  let busy = false;
  window.checkSession = async () => {
    if (busy) return;
    busy = true;
    try {
      const r = await fetch(`session.json?t=${Date.now()}`, { cache: "no-store", redirect: "manual" });
      if (r.type === "opaqueredirect" || r.status === 401) {
        // 離線程式一起移除，重新登入後才會整套重新存
        for (const g of await navigator.serviceWorker?.getRegistrations() ?? []) await g.unregister();
        for (const k of await caches.keys()) await caches.delete(k);
        location.replace(`${location.pathname}?login=${Date.now()}`);
        return;                                   // 換頁中，不要再檢查
      }
    } catch { /* 沒網路 */ }
    busy = false;
  };
  checkSession();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkSession(); });
}

// 網頁版（iPhone、iPad、電腦）：離線快取；發新版時自動換新並重新整理一次
if (!native && "serviceWorker" in navigator && window.WEB_VERSION && (location.protocol === "https:" || location.hostname === "localhost")) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").catch(() => {});
  let done = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !done) { done = true; location.reload(); } });
  navigator.serviceWorker.ready.then(r => r.active.postMessage("more"));   // 各系統的圖在背景慢慢存
}

checkUpdate();
}
