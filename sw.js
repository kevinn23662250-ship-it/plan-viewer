// 版本 1.19：內容變了瀏覽器才會換新
const CACHE = "tf-1.19-d8b7e6ce";
const SHELL = ["./", "index.html", "app.js", "native.js", "data/plans.js", "data/sheets.js", "data/arch.js", "manifest.webmanifest", "icon-192.png", "apple-touch-icon.png"];
const MORE = ["data/mep/bailing.drain.js", "data/mep/bailing.fire.js", "data/mep/bailing.light.js", "data/mep/bailing.pit.js", "data/mep/bailing.power.js", "data/mep/bailing.spk.js", "data/mep/bailing.vent.js", "data/mep/bailing.water.js", "data/mep/bailing.weak.js", "data/mep/wenlin.drain.js", "data/mep/wenlin.fire.js", "data/mep/wenlin.light.js", "data/mep/wenlin.power.js", "data/mep/wenlin.vent.js", "data/mep/wenlin.water.js", "data/mep/wenlin.weak.js", "data/mep/wuxing.cctv.js", "data/mep/wuxing.drain.js", "data/mep/wuxing.fire.js", "data/mep/wuxing.gas.js", "data/mep/wuxing.light.js", "data/mep/wuxing.power.js", "data/mep/wuxing.vent.js", "data/mep/wuxing.water.js", "data/mep/wuxing.weak.js", "data/sheet/bailing-drain-sewer-notes.js", "data/sheet/bailing-drain-sewer-riser.js", "data/sheet/bailing-elec-ev.js", "data/sheet/bailing-elec-feeder.js", "data/sheet/bailing-elec-ground.js", "data/sheet/bailing-elec-kitchen.js", "data/sheet/bailing-elec-notes.js", "data/sheet/bailing-elec-notes2.js", "data/sheet/bailing-elec-riser.js", "data/sheet/bailing-elec-sld.js", "data/sheet/bailing-fire-calc.js", "data/sheet/bailing-fire-exempt.js", "data/sheet/bailing-fire-gen.js", "data/sheet/bailing-fire-notes.js", "data/sheet/bailing-fire-riser.js", "data/sheet/bailing-fire-spk-notes.js", "data/sheet/bailing-pit-all.js", "data/sheet/bailing-rain-notes.js", "data/sheet/bailing-rain-recycle.js", "data/sheet/bailing-rain-riser.js", "data/sheet/bailing-vent-air.js", "data/sheet/bailing-vent-beam.js", "data/sheet/bailing-vent-notes.js", "data/sheet/bailing-water-meter.js", "data/sheet/bailing-water-notes.js", "data/sheet/bailing-water-riser.js", "data/sheet/bailing-weak-boxes.js", "data/sheet/bailing-weak-lightning.js", "data/sheet/bailing-weak-notes.js", "data/sheet/bailing-weak-riser.js", "data/sheet/wenlin-drain-notes.js", "data/sheet/wenlin-drain-riser.js", "data/sheet/wenlin-elec-notes.js", "data/sheet/wenlin-elec-riser.js", "data/sheet/wenlin-elec-sld.js", "data/sheet/wenlin-fire-notes.js", "data/sheet/wenlin-fire-riser.js", "data/sheet/wenlin-vent-notes.js", "data/sheet/wenlin-water-notes.js", "data/sheet/wenlin-water-riser.js", "data/sheet/wenlin-weak-lightning.js", "data/sheet/wenlin-weak-notes.js", "data/sheet/wenlin-weak-riser.js", "data/sheet/wuxing-cctv-b1f.js", "data/sheet/wuxing-cctv-notes.js", "data/sheet/wuxing-drain-1f.js", "data/sheet/wuxing-drain-ac.js", "data/sheet/wuxing-drain-b1f.js", "data/sheet/wuxing-drain-notes.js", "data/sheet/wuxing-drain-rain.js", "data/sheet/wuxing-drain-riser.js", "data/sheet/wuxing-elec-b1f.js", "data/sheet/wuxing-elec-box1.js", "data/sheet/wuxing-elec-box2.js", "data/sheet/wuxing-elec-box3.js", "data/sheet/wuxing-elec-box4.js", "data/sheet/wuxing-elec-box5.js", "data/sheet/wuxing-elec-box6.js", "data/sheet/wuxing-elec-facade.js", "data/sheet/wuxing-elec-gen.js", "data/sheet/wuxing-elec-gen114.js", "data/sheet/wuxing-elec-gensld.js", "data/sheet/wuxing-elec-kitchen.js", "data/sheet/wuxing-elec-legend.js", "data/sheet/wuxing-elec-meter.js", "data/sheet/wuxing-elec-notes.js", "data/sheet/wuxing-elec-panel.js", "data/sheet/wuxing-elec-riser.js", "data/sheet/wuxing-elec-sld.js", "data/sheet/wuxing-elec-tpc.js", "data/sheet/wuxing-fire-alarm.js", "data/sheet/wuxing-fire-b1f-3d.js", "data/sheet/wuxing-fire-check.js", "data/sheet/wuxing-fire-foam-b1f.js", "data/sheet/wuxing-fire-foam-iso.js", "data/sheet/wuxing-fire-foam-note.js", "data/sheet/wuxing-fire-foam.js", "data/sheet/wuxing-fire-hydrant-iso.js", "data/sheet/wuxing-fire-hydrant.js", "data/sheet/wuxing-fire-notes.js", "data/sheet/wuxing-fire-room114.js", "data/sheet/wuxing-fire-speaker.js", "data/sheet/wuxing-fire-table.js", "data/sheet/wuxing-fire-tank.js", "data/sheet/wuxing-gas-notes.js", "data/sheet/wuxing-gas-table.js", "data/sheet/wuxing-vent-notes.js", "data/sheet/wuxing-water-b1f.js", "data/sheet/wuxing-water-meter.js", "data/sheet/wuxing-water-notes.js", "data/sheet/wuxing-water-riser.js", "data/sheet/wuxing-weak-box.js", "data/sheet/wuxing-weak-cabinet.js", "data/sheet/wuxing-weak-legend.js", "data/sheet/wuxing-weak-lightning.js", "data/sheet/wuxing-weak-notes.js", "data/sheet/wuxing-weak-riser.js"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("message", e => {
  if (e.data !== "more") return;
  e.waitUntil(caches.open(CACHE).then(async c => {
    for (const u of MORE) {
      if (await c.match(u)) continue;
      const r = await fetch(u, { cache: "reload" }).catch(() => null);
      if (r?.ok && r.type === "basic" && !r.redirected) await c.put(u, r);
    }
  }));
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
