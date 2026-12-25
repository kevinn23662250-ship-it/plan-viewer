// 版本 1.14：內容變了瀏覽器才會換新
const CACHE = "tf-1.14-5adcb09d";
const SHELL = ["./", "index.html", "app.js", "native.js", "data/plans.js", "data/sheets.js", "data/arch.js", "manifest.webmanifest", "icon-192.png", "apple-touch-icon.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // 登入相關的一律走網路，不能拿存檔：Cloudflare 登入回呼、登入檢查、重新登入
  if (u.pathname.startsWith("/cdn-cgi/") || u.pathname.endsWith("/session.json") || u.searchParams.has("login")) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(e.request);
    if (e.request.mode !== "navigate" && (r.redirected || r.type !== "basic")) return Response.error();   // 被轉去登入頁
    if (r.ok && r.type === "basic" && !r.redirected) c.put(e.request, r.clone());
    return r;
  }));
});
