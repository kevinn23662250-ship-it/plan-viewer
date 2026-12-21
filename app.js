// 搶救台服最後工程師：彩色平面圖檢視（只看不改）
{
const NS = "http://www.w3.org/2000/svg";
const $ = id => document.getElementById(id);
const svg = $("plan"), view = $("view");
// 標準層（同一張圖用在好幾層）只存一份，這裡展開成各自的樓層
const plans = (window.PLANS || []).map(p => p.ref != null ? { ...window.PLANS[p.ref], ...p } : p);

// 色盲友善配色（Okabe–Ito 色系調淡），依一般配色的不同顏色依序對應
const CVD = ["#9FD3F5", "#F5C77A", "#8FD6BF", "#F3EC8C", "#EFA582", "#DDB0CF", "#7FA8D6",
             "#C9C9C9", "#A6A0D9", "#E3C9A6", "#B5D99C", "#F2B6B6"];
const KEEP = new Set(["牆柱", "未命名", "管道間"]);   // 這幾類兩種配色都一樣

const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
let mode = store.get("mode", "both");
let cvd = store.get("cvd", "0") === "1";
let plan = null, labels = [];

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

function colorsFor(p) {
  const map = new Map(); let i = 0;
  return p.cats.map(c => {
    if (!cvd || c.fixed || KEEP.has(c.n)) return c.c;
    if (!map.has(c.c)) map.set(c.c, CVD[i++ % CVD.length]);
    return map.get(c.c);
  });
}

function paintColors() {
  const cols = colorsFor(plan);
  view.querySelectorAll("path[data-c]").forEach(e => e.setAttribute("fill", cols[+e.dataset.c]));
  $("legList").innerHTML = "";
  plan.cats.forEach((c, i) => {
    if (!c.legend) return;
    const li = document.createElement("li");
    const sw = document.createElement("i");
    sw.style.background = cols[i];
    if (c.n === "管道間") sw.style.backgroundImage =
      "linear-gradient(to top right,transparent 46%,#555 47%,#555 53%,transparent 54%),linear-gradient(to bottom right,transparent 46%,#555 47%,#555 53%,transparent 54%)";
    li.append(sw, document.createTextNode(c.n));
    $("legList").appendChild(li);
  });
  const d = plan.mep?.[sys];
  $("legend").classList.toggle("wide", !!d);
  if (d) {
    const head = t => { const li = document.createElement("li"); li.className = "lh"; li.textContent = t; $("legList").appendChild(li); };
    head(`${SYS[sys]}線路`);
    for (const [n, c] of d.groups) {
      const li = document.createElement("li"), sw = document.createElement("i");
      sw.className = "ln"; sw.style.background = c;
      li.append(sw, document.createTextNode(n));
      $("legList").appendChild(li);
    }
    const items = MEP_LEGEND[plan.site]?.[sys] || [];
    if (items.length) head("符號");
    for (const it of items) {
      const li = document.createElement("li");
      if (it.head) { li.className = "lsub"; li.textContent = it.t; $("legList").appendChild(li); continue; }
      const ic = document.createElementNS(NS, "svg");
      ic.setAttribute("viewBox", `0 0 ${it.w} ${it.h}`);
      ic.setAttribute("class", "sym");
      drawVec(it, ic, "sym");
      const tx = document.createElement("span");
      tx.textContent = it.t;
      li.append(ic, tx);
      $("legList").appendChild(li);
    }
  }
  $("cvd").setAttribute("aria-pressed", cvd);
}

// 依工地分組，工地內依樓層排序（B2、B1、1F、2F…、RF）
const floorKey = f => /^B(\d+)/i.test(f) ? -+f.match(/\d+/)[0] : /^R/i.test(f) ? 999 : parseFloat(f) || 0;
const sites = [];
plans.forEach((p, i) => {
  let s = sites.find(x => x.name === p.site);
  if (!s) sites.push(s = { name: p.site, items: [] });
  s.items.push(i);
});
// 有指定順序（ord）就照指定，沒有就依樓層名稱排
const ordOf = i => plans[i].ord ?? floorKey(plans[i].floor);
sites.forEach(s => s.items.sort((a, b) => ordOf(a) - ordOf(b)));
let site = null;

function openSite(s) {
  site = s;
  store.set("site", s.name);
  $("home").hidden = true;
  $("siteName").textContent = s.name;
  const fl = $("floorSel");
  fl.textContent = "";
  const ph = document.createElement("option");        // 還沒選樓層時顯示「選樓層」
  ph.value = ""; ph.textContent = "選樓層"; ph.disabled = true;
  fl.appendChild(ph);
  for (const i of [...s.items].reverse()) {           // 選單由上往下：頂樓在上、筏基在下，跟建築物一樣
    const o = document.createElement("option");
    o.value = i; o.textContent = plans[i].floor;
    fl.appendChild(o);
  }
  // 系統說明（各系統的昇位圖、說明）放在下方控制列
  const ss = $("sheetSel");
  ss.textContent = "";
  const o0 = document.createElement("option");
  o0.value = ""; o0.textContent = "系統說明";
  ss.appendChild(o0);
  const groups = new Map();
  SHEETS.forEach((sh, i) => {
    if (sh.site !== s.name) return;
    if (!groups.has(sh.group)) groups.set(sh.group, []);
    groups.get(sh.group).push([i, `${sh.group} ${sh.name}`]);
  });
  for (const [g, items] of groups) {
    const og = document.createElement("optgroup");
    og.label = g;
    for (const [v, t] of items) {
      const o = document.createElement("option");
      o.value = v; o.textContent = t;
      og.appendChild(o);
    }
    ss.appendChild(og);
  }
  ss.disabled = !groups.size;
  setSheet("");
  // 進工地先不顯示圖，等選了樓層才出現圖和系統選單
  fl.value = "";
  curIdx = null; prev = null;
  setKind("plan");
}
// 圖面類別：平面圖（各樓層）／建築圖（建築、裝潢：每張 DXF 一個選項）
const ARCH_DOCS = window.ARCH_DOCS || [];
const SHEETS = window.SHEETS || [], MEP_LEGEND = window.MEP_LEGEND || {};
let kind = "plan", curIdx = null;
function fillSel(sel, ph, opts) {                     // 下拉選單：灰色提示＋選項
  sel.textContent = "";
  const o0 = document.createElement("option");
  o0.value = ""; o0.textContent = ph; o0.disabled = true;
  sel.appendChild(o0);
  for (const [v, t] of opts) {
    const o = document.createElement("option");
    o.value = v; o.textContent = t;
    sel.appendChild(o);
  }
  sel.value = "";
}
let archTexts = [], archId = null;                   // 建築圖：目前那張的文字（縮小時藏小字）
function showHint(t, sub) {                            // 清掉圖，中間顯示提示
  plan = null; labels = []; mepTexts = []; archTexts = []; PV.on = false;
  view.textContent = "";
  $("hintT").textContent = t; $("hintS").textContent = sub;
  $("app").classList.add("noplan");
  $("app").classList.remove("archon");
}
// 建築圖：先選類別（建築、裝潢），再選那一類裡的圖（檔名）
let ARCH_GROUPS = [];
function archGroups() {
  const m = new Map();
  for (const a of ARCH_DOCS.filter(a => a.site === site.name)) {
    if (!m.has(a.group)) m.set(a.group, []);
    m.get(a.group).push([a.id, a.name]);
  }
  return [...m];
}
function setKind(k) {
  kind = k;
  $("kindSel").value = k;
  $("floorPick").hidden = k !== "plan";
  $("archPick").hidden = k !== "arch";
  $("itemPick").hidden = true;
  if (k === "plan") {
    if (curIdx != null) load(curIdx);
    else showHint("請先選樓層", "從上方「樓層」選單挑一層");
  } else if (k === "work") {
    showHint(`${site.name} 的施工圖還沒放進來`, "圖之後會隨 App 更新加進來");
  } else {
    ARCH_GROUPS = archGroups();
    fillSel($("grpSel"), "選類別", ARCH_GROUPS.map(([g], i) => [i, g]));
    if (ARCH_GROUPS.length) showHint("請先選類別", "從上方「類別」選單挑「" + ARCH_GROUPS.map(g => g[0]).join("」或「") + "」");
    else showHint(`${site.name} 的建築圖還沒放進來`, "圖之後會隨 App 更新加進來");
  }
}
$("grpSel").onchange = e => {
  const [name, items] = ARCH_GROUPS[+e.target.value];
  fillSel($("archSel"), "選圖", items);
  $("itemPick").hidden = false;
  showHint(`請選${name}的圖`, `從上方「圖」選單挑一張（共 ${items.length} 張）`);
};
$("kindSel").onchange = e => setKind(e.target.value);
$("archSel").onchange = e => loadArch(e.target.value);
// 建築圖每張一個檔（data/arch/<id>.js），選到才載入
const archCache = {}, archWait = {};
window.ARCH_LOADED = (id, d) => { archCache[id] = d; archWait[id]?.(d); };
function loadArch(id) {
  archId = id;
  const show = d => {
    if (archId !== id || kind !== "arch") return;
    plan = null; labels = []; mepTexts = [];
    view.textContent = "";
    $("app").classList.remove("noplan");
    $("app").classList.add("archon");
    $("title").textContent = `${d.group} ${d.name}`;
    for (const [x, y, w, h] of d.pages) el("rect", { x, y, width: w, height: h, class: "page" }, view);
    archTexts = drawVec(d, el("g", { class: "arch" }, view), "sh");
    Object.assign(PV, { on: true, w: d.w, h: d.h });
    PV.fit();
  };
  if (archCache[id]) return show(archCache[id]);
  showHint("圖載入中…", "大張的圖要幾秒鐘");
  archWait[id] = show;
  const s = document.createElement("script");
  s.src = `data/arch/${id}.js`;
  s.onerror = () => showHint("這張圖讀不到", "請更新 App 後再試");
  document.head.appendChild(s);
}

// ---- 向量圖（機電疊圖、整頁圖共用）：線、實心、文字 ----
const TXT = 1.05;                                     // CAD 字高 → SVG 字級
function drawVec(d, parent, cls) {
  for (const [c, p] of d.fills || []) el("path", { d: p, fill: c, class: cls + "f" }, parent);
  for (const [c, p] of d.strokes || []) el("path", { d: p, stroke: c, class: cls + "l" }, parent);
  const tg = el("g", { class: cls + "t" }, parent), out = [];
  const VA = { b: "alphabetic", m: "central", t: "hanging" }, HA = { s: "start", m: "middle", e: "end" };
  for (const [x, y, h, r, str, c, ha, va] of d.texts || []) {
    const t = el("text", { x, y, "font-size": h * TXT, fill: c, "text-anchor": HA[ha], "dominant-baseline": VA[va] }, tg);
    if (r) t.setAttribute("transform", `rotate(${r} ${x} ${y})`);
    const lines = str.split("\n");
    if (lines.length === 1) t.textContent = str;
    else lines.forEach((ln, i) => { const ts = el("tspan", { x, dy: i ? h * 1.6 : 0 }, t); ts.textContent = ln; });
    out.push({ e: t, h });
  }
  return out;
}

// 系統說明（昇位圖、說明…）：白紙黑線，在自己的畫面裡縮放
const sheetView = $("sheetView");
function loadSheet(sh) {
  sheetView.textContent = "";
  for (const [x, y, w, h] of sh.pages) el("rect", { x, y, width: w, height: h, class: "page" }, sheetView);
  drawVec(sh, sheetView, "sh");
  $("sheetTitle").textContent = `${sh.group} ${sh.name}`;
  Object.assign(SV, { on: true, w: sh.w, h: sh.h, auto: true });
  SV.fit();
}
function goHome() { $("home").hidden = false; store.set("site", ""); }

function thumb(p) {                                    // 工地卡片上的縮圖（只有填色）
  const t = document.createElementNS(NS, "svg");
  const pad = Math.max(p.w, p.h) * 0.06;
  t.setAttribute("viewBox", `${-pad} ${-pad} ${p.w + 2 * pad} ${p.h + 2 * pad}`);
  const cols = colorsFor(p);
  for (const [ci, d] of p.fills) el("path", { d, fill: cols[ci], "fill-rule": "evenodd" }, t);
  return t;
}

function load(idx) {
  archTexts = []; archId = null;
  $("app").classList.remove("archon");
  plan = plans[idx] || plans[0];
  curIdx = idx;
  Object.assign(PV, { on: true, w: plan.w, h: plan.h });
  $("app").classList.remove("noplan");
  $("floorSel").value = idx;
  view.textContent = "";
  for (const [ci, d] of plan.fills) el("path", { d, "data-c": ci, "fill-rule": "evenodd" }, view);
  if (plan.solid) el("path", { d: plan.solid, fill: "#191919" }, view);
  el("path", { d: plan.lines, class: "lines" }, view);
  if (plan.gaps) el("path", { d: plan.gaps, class: "gaps" }, view);
  const lg = el("g", { class: "lab" }, view);
  labels = plan.labels.map(([x, y, s, n, a, r, hw]) => {
    const g = el("g", {}, lg);
    const t1 = el("text", { x, class: "n" }, g);
    t1.textContent = n;
    let t2 = null;
    if (a) { t2 = el("text", { x, class: "a" }, g); t2.textContent = a; }
    r = r ?? s * n.length / 1.7;
    return { g, t1, t2, x, y, s, n, a, r, hw: hw ?? r };
  });
  for (const [x, y, t] of plan.notes) {
    const e = el("text", { x, y, class: "note", "font-size": 18, "stroke-width": 3.5 }, lg);
    e.textContent = t;
  }
  mepG = el("g", { id: "mep" }, view);
  $("title").textContent = `${plan.site} ${plan.title}`;
  setSys(sys, true);
  paintColors();
  PV.fit();
}

// ---- 縮放與平移：平面圖、系統說明各有一個畫面，各自縮放拖曳 ----
let active = null;                                    // 鍵盤 +/- 作用在最後碰過的畫面
function makeViewer(svgEl, gEl, onApply) {
  const V = { cur: { k: 1, x: 0, y: 0 }, auto: true, prev: null, w: 1, h: 1, on: false };
  const bounds = () => svgEl.getBoundingClientRect();
  V.fitK = () => {
    const r = bounds(), pad = Math.min(r.width, r.height) * 0.04 + 8;
    return Math.min((r.width - 2 * pad) / V.w, (r.height - 2 * pad) / V.h);
  };
  V.apply = () => {
    if (!V.on) return;
    gEl.setAttribute("transform", `translate(${V.cur.x} ${V.cur.y}) scale(${V.cur.k})`);
    onApply?.(V.cur.k);
  };
  V.fit = () => {
    V.auto = true;
    const r = bounds();
    if (!V.on || !r.width || !r.height) return;      // 畫面藏起來時先不算，出現時再置中
    const k = V.fitK();
    V.cur = { k, x: (r.width - V.w * k) / 2, y: (r.height - V.h * k) / 2 };
    V.prev = r; V.apply();
  };
  V.zoomAt = (f, sx, sy) => {
    if (!V.on) return;
    const k0 = V.fitK(), k = Math.min(Math.max(V.cur.k * f, k0 * 0.5), Math.max(k0 * 80, 6));
    f = k / V.cur.k;
    V.cur = { k, x: sx - (sx - V.cur.x) * f, y: sy - (sy - V.cur.y) * f };
    V.auto = false; V.apply();
  };
  V.center = () => { const r = bounds(); return [r.width / 2, r.height / 2]; };
  V.zoomC = f => V.zoomAt(f, ...V.center());
  const pts = new Map(); let last = null, lastTap = 0;
  svgEl.addEventListener("pointerdown", e => {
    active = V;
    svgEl.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    svgEl.classList.add("drag");
    if (pts.size === 1) {
      const now = Date.now();
      if (now - lastTap < 300) { const r = bounds(); V.zoomAt(2, e.clientX - r.left, e.clientY - r.top); }
      lastTap = now;
    }
    last = null;
  });
  svgEl.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const r = bounds(), p = [...pts.values()];
    const mx = p.reduce((s, q) => s + q[0], 0) / p.length - r.left;
    const my = p.reduce((s, q) => s + q[1], 0) / p.length - r.top;
    const dist = p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0;
    if (last && last.n === p.length) {
      V.cur.x += mx - last.mx; V.cur.y += my - last.my; V.auto = false;
      if (p.length > 1 && last.dist > 0) V.zoomAt(dist / last.dist, mx, my); else V.apply();
    }
    last = { mx, my, dist, n: p.length };
  });
  const up = e => { pts.delete(e.pointerId); last = null; if (!pts.size) svgEl.classList.remove("drag"); };
  svgEl.addEventListener("pointerup", up);
  svgEl.addEventListener("pointercancel", up);
  svgEl.addEventListener("wheel", e => {
    e.preventDefault();
    active = V;
    const r = bounds();
    V.zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  new ResizeObserver(() => {                          // 轉向、切換分割時跟著調整
    const r = bounds();
    if (!V.on || !r.width || !r.height) return;
    if (V.auto || !V.prev) V.fit();
    else { V.cur.x += (r.width - V.prev.width) / 2; V.cur.y += (r.height - V.prev.height) / 2; V.prev = r; V.apply(); }
  }).observe(svgEl);
  return V;
}

// 平面圖：字的大小跟著縮放
function planApply(k) {
  // 太小看不清楚的字先藏起來，放大後再出現
  // 字的大小跟著房間：縮小時至少維持 13px 好讀，但不超出房間；房間太小放不下就先藏起來
  for (const L of labels) {
    const room = 2 * L.hw * k * 0.85;                     // 房間在標字那一列可用的寬度 px（窄長房間看寬度）
    const tall = 2 * L.r * k * 0.8 / (L.a && mode === "both" ? 1.9 : 1);   // 字也不能比房間高
    const f = Math.min(room / Math.max(L.n.length, 2), tall, Math.max(L.s * k, 13));
    const show = mode !== "none" && f >= 8;
    L.g.style.display = show ? "" : "none";
    if (!show) continue;
    const f2 = L.a ? Math.min(f * 0.72, room / (L.a.length * 0.58)) : 0;
    const sub = mode === "both" && f2 >= 7;
    L.t1.setAttribute("font-size", f / k);
    L.t1.setAttribute("stroke-width", f * 0.2 / k);
    L.t1.setAttribute("y", L.y - (sub ? f * 0.55 : 0) / k);
    if (L.t2) {
      L.t2.style.display = sub ? "" : "none";
      if (sub) {
        L.t2.setAttribute("font-size", f2 / k);
        L.t2.setAttribute("stroke-width", f2 * 0.2 / k);
        L.t2.setAttribute("y", L.y + f * 0.6 / k);
      }
    }
  }
  for (const T of archTexts) T.e.style.display = T.h * TXT * k < 2.5 ? "none" : "";
  const nf = plan?.tags ? Math.max(18, 10 / k) : 18;     // 梁號、柱號等編號：縮小看也維持 10px，不藏
  view.querySelectorAll(".note").forEach(e => {
    e.style.display = mode === "none" || nf * k < 7 ? "none" : "";
    e.setAttribute("font-size", nf); e.setAttribute("stroke-width", nf / 5);
  });
  for (const T of mepTexts) T.e.style.display = mode === "none" || T.h * TXT * k < 4 ? "none" : "";
  // 比例尺：挑一個在畫面上 60–140px 的整數長度
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
  const m = steps.find(v => v * 100 * k >= 60) ?? 50;
  $("scaleBar").style.width = `${m * 100 * k}px`;
  $("scaleTxt").textContent = m < 1 ? `${m * 100} cm` : `${m} m`;
}
const PV = makeViewer(svg, view, planApply);
const SV = makeViewer($("sheet"), sheetView);
active = PV;
$("zin").onclick = () => PV.zoomC(1.6);
$("zout").onclick = () => PV.zoomC(1 / 1.6);
$("zfit").onclick = () => PV.fit();
$("szin").onclick = () => SV.zoomC(1.6);
$("szout").onclick = () => SV.zoomC(1 / 1.6);
$("szfit").onclick = () => SV.fit();
let prev = null;
addEventListener("keydown", e => {
  if (!$("home").hidden) return;
  if (e.key === "+" || e.key === "=") active.zoomC(1.4);
  else if (e.key === "-") active.zoomC(1 / 1.4);
  else if (e.key === "0") active.fit();
});

// ---- 系統說明與視窗分割 ----
let split = store.get("split", "off"), sheetIdx = "";
function layout() {
  const has = sheetIdx !== "";
  $("panes").className = split !== "off" ? `split-${split}` : "";
  $("stage").hidden = split === "off" && has;          // 不分割時，選了系統說明就整頁看說明
  $("stage2").hidden = split === "off" && !has;
  $("sheetHint").hidden = has;
  $("zoom2").hidden = !has;
  $("sheetClose").hidden = !has;
  $("sheetSel").classList.toggle("on", has);
  $("splitSel").classList.toggle("on", split !== "off");
  $("splitSel").value = split;
}
function setSheet(v) {
  sheetIdx = v === "" ? "" : +v;
  $("sheetSel").value = v;
  if (sheetIdx === "") { SV.on = false; sheetView.textContent = ""; $("sheetTitle").textContent = ""; }
  layout();
  if (sheetIdx !== "") loadSheet(SHEETS[sheetIdx]);
}
$("sheetSel").onchange = e => setSheet(e.target.value);
$("sheetClose").onclick = () => setSheet("");
$("splitSel").onchange = e => { split = e.target.value; store.set("split", split); layout(); };
layout();

// ---- 控制列 ----
function setMode(m) {
  mode = m; store.set("mode", m);
  $("modeSel").value = m;
  PV.apply();
}
$("modeSel").onchange = e => setMode(e.target.value);
// 機電系統（電氣、弱電、給水、排水、消防）：之後另外套在底圖上，目前先有選項
const SYS = { none: "無", light: "電氣－照明", power: "電氣－插座", weak: "弱電", water: "給水", drain: "排水", fire: "消防", vent: "通風" };
let sys = store.get("sys", "none"), noteTimer = 0;
$("floorSel").onchange = e => load(+e.target.value);
let mepG = null, mepTexts = [];
function drawMep() {
  if (!plan || !mepG) return;
  mepG.textContent = "";
  mepTexts = [];
  const d = plan.mep?.[sys];
  view.classList.toggle("mepon", !!d);
  if (d) mepTexts = drawVec(d, mepG, "mep");
  paintColors();
  PV.apply();
}
function setSys(s, quiet) {
  sys = SYS[s] ? s : "none"; store.set("sys", sys);
  $("sysSel").value = sys;
  drawMep();
  const note = $("sysNote");
  clearTimeout(noteTimer);
  if (sys === "none" || !plan || plan.mep?.[sys] || quiet) { note.hidden = true; return; }
  note.textContent = `${plan.floor} 的${SYS[sys]}圖還沒套上`;
  note.hidden = false;
  noteTimer = setTimeout(() => note.hidden = true, 2500);
}
$("sysSel").onchange = e => { setLeg(false); setSys(e.target.value); };
$("cvd").onclick = () => { cvd = !cvd; store.set("cvd", cvd ? "1" : "0"); paintColors(); };
function setLeg(open) {
  $("legend").classList.toggle("closed", !open);
  $("legBtn").setAttribute("aria-expanded", open);
  $("legArrow").textContent = open ? "▾" : "▸";
}
$("legBtn").onclick = () => setLeg($("legend").classList.contains("closed"));
$("back").onclick = goHome;
for (const s of sites) {
  const li = document.createElement("li"), b = document.createElement("button");
  const name = document.createElement("b"), info = document.createElement("small");
  name.textContent = s.name;
  const fs = s.items.map(i => plans[i].floor);
  info.textContent = `${fs.length} 個樓層：${fs.length > 4 ? fs[0] + "～" + fs.at(-1) : fs.join("、")}`;
  b.append(thumb(plans[s.items.find(i => plans[i].floor === "1F") ?? s.items[0]]), name, info);   // 縮圖優先用 1F
  b.onclick = () => openSite(s);
  li.appendChild(b);
  $("sites").appendChild(li);
}
setMode(mode);
const lastSite = sites.find(s => s.name === store.get("site", ""));   // 上次在看的工地直接打開
if (lastSite) openSite(lastSite);
}
