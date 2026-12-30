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
let mode = store.get("mode", "both");                 // 底圖的字：both 面積＋名稱、name 只有名稱、base 都不顯示
if (mode === "none") mode = "base";                   // 1.12 以前選過「全部隱藏」（已拿掉）的，換成最接近的「底圖隱藏」
let noWire = store.get("wire", "1") === "0";          // 迴路隱藏：系統只留圖示
const named = () => mode === "both" || mode === "name";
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
  const d = mepOf(plan, sys);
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
  $("sysSel").replaceChildren(...["none", ...sysOf(s)].map(k => Object.assign(document.createElement("option"), { value: k, textContent: SYS[k] })));
  if (!sysOf(s).includes(sys)) sys = "none";
  if (!sysOf(s).includes(qSys)) qSys = "none";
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
  if (QTY[s.name]) $("kindSel").appendChild(qtyOpt); else qtyOpt.remove();
  qOn = false; qPick = null; qFrom = ""; qPos = [0, 0];
  setSheet("");
  // 進工地先不顯示圖，等選了樓層才出現圖和系統選單
  fl.value = "";
  curIdx = null; prev = null;
  setKind("plan");
}
// 圖面類別：平面圖（各樓層）／建築圖（建築、裝潢：每張 DXF 一個選項）／施工圖（接地…：圖片）／數量表（設備數量）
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
  beamDraw();
  setUnit(0);
  $("toc").hidden = true;
  view.textContent = "";
  $("hintT").textContent = t; $("hintS").textContent = sub;
  $("app").classList.add("noplan");
  $("app").classList.remove("archon");
}
// 建築圖、施工圖：先選類別（建築、裝潢、接地…），再選那一類裡的圖
const KIND_NAME = { arch: "建築圖", work: "施工圖" };
let ARCH_GROUPS = [];
function archGroups() {
  const m = new Map();
  for (const a of ARCH_DOCS.filter(a => a.site === site.name && (a.kind || "arch") === kind)) {
    if (!m.has(a.group)) m.set(a.group, []);
    m.get(a.group).push([a.id, a.name]);
  }
  return [...m];
}
function setKind(k) {
  kind = k;
  $("kindSel").value = k;
  $("floorPick").hidden = k !== "plan";
  $("archPick").hidden = k === "plan" || k === "qty";
  $("itemPick").hidden = true;
  $("app").classList.toggle("qtyon", k === "qty");
  $("qty").hidden = k !== "qty";
  $("sysSel").options[0].textContent = k === "qty" ? "全部系統" : "無（全關）";
  $("sysSel").value = k === "qty" ? qSys : sys;
  if (k !== "plan" || curIdx == null) { qOn = false; qList(); }
  layout();
  if (k === "qty") {
    archId = null;
    $("toc").hidden = true;
    setMeas(false);
    $("app").classList.remove("noplan", "archon");
    qDraw();
  } else if (k === "plan") {
    if (curIdx != null) load(curIdx);
    else showHint("請先選樓層", "從上方「樓層」選單挑一層");
  } else {
    archId = null;
    ARCH_GROUPS = archGroups();
    fillSel($("grpSel"), "選類別", ARCH_GROUPS.map(([g], i) => [i, g]));
    if (ARCH_GROUPS.length) showHint("請先選類別", "從上方「類別」選單挑「" + ARCH_GROUPS.map(g => g[0]).join("」或「") + "」");
    else showHint(`${site.name} 的${KIND_NAME[k]}還沒放進來`, "圖之後會隨 App 更新加進來");
  }
}
$("grpSel").onchange = e => {
  const [name, items] = ARCH_GROUPS[+e.target.value];
  fillSel($("archSel"), "選圖", items);
  $("itemPick").hidden = false;
  archId = null;
  showHint(`請選${name}的圖`, `從上方「圖」選單挑一張（共 ${items.length} 張）`);
  if (kind === "arch") showToc();
};
// 圖面目錄：這一類每份圖的每一頁（圖號、圖名），點了直接開到那一頁
let archPage = -1;
function showToc() {
  const items = ARCH_GROUPS[+$("grpSel").value]?.[1] || [], box = $("tocList");
  box.textContent = "";
  $("tocHead").textContent = `${ARCH_GROUPS[+$("grpSel").value][0]} 圖面目錄`;
  $("tocClose").hidden = !archId;                      // 還沒開圖：目錄就是主畫面，不用關
  let cur = null;
  for (const [id, name] of items) {
    const doc = ARCH_DOCS.find(a => a.id === id);
    const h = document.createElement("h4");
    h.textContent = name;
    box.appendChild(h);
    const rows = doc.toc.map(([no, t], i) => [no, t, i]).sort((a, b) => a[0].localeCompare(b[0], "en", { numeric: true }) || a[2] - b[2]);
    for (const [no, t, i] of rows) {
      const b = document.createElement("button"), n = document.createElement("b"), s = document.createElement("span");
      n.textContent = no; s.textContent = t;
      if (no) b.append(n);
      b.append(s);
      if (id === archId && i === archPage) { b.className = "on"; cur = b; }
      b.onclick = () => loadArch(id, i);
      box.appendChild(b);
    }
  }
  $("toc").hidden = false;
  box.scrollTop = 0;
  cur?.scrollIntoView({ block: "center" });
}
$("tocBtn").onclick = showToc;
$("tocClose").onclick = () => { $("toc").hidden = true; };
$("kindSel").onchange = e => { qView = "tab"; qFrom = ""; setKind(e.target.value); };
$("archSel").onchange = e => loadArch(e.target.value);
// 圖很大的資料各自一個檔（data/<名稱>.js），選到才載入：arch 建築圖、mep 系統的線路和圖示、sheet 系統說明
const got = {}, wait = {};
window.DATA_LOADED = (f, d) => { got[f] = d; const w = wait[f] || []; delete wait[f]; for (const [show] of w) show(d); };
function need(f, show, fail) {
  if (got[f]) return show(got[f]);
  if (wait[f]) return wait[f].push([show, fail]);
  wait[f] = [[show, fail]];
  const s = document.createElement("script");
  s.src = `data/${f}.js`;
  s.onerror = () => { s.remove(); const w = wait[f]; delete wait[f]; for (const [, bad] of w) bad(); window.checkSession?.(); };   // checkSession：網頁版可能是登入過期
  document.head.appendChild(s);
}
const cantRead = () => ["這張圖讀不到", window.WEB_VERSION ? "請確認網路後再選一次" : "請更新 App 後再試"];
// 建築圖（data/arch/<id>.js）、施工圖（圖片 data/work/<id>.png）
const archCache = {};
function goPage(d, page) {                             // page < 0：整份圖一起看
  PV.rect = page < 0 ? null : d.pages[page];
  $("toc").hidden = true;
  PV.fit();
}
function archTitle(k) {                                // 右上圖名：畫面中央是哪一頁就寫哪一頁，看整份時寫檔名
  const d = archCache[archId], toc = ARCH_DOCS.find(a => a.id === archId)?.toc;
  if (!d) return;
  const [cx, cy] = PV.center(), x = (cx - PV.cur.x) / k, y = (cy - PV.cur.y) / k;
  archPage = !toc ? -1 : d.pages.findIndex(([a, b, w, h]) =>
    x >= a && x <= a + w && y >= b && y <= b + h && (d.pages.length === 1 || w * k > cx || h * k > cy));
  const t = toc?.[archPage];
  $("title").textContent = t ? t.join(" ").trim() : `${d.group} ${d.name}`;
}
function loadArch(id, page = -1) {
  if (id === archId && page >= 0 && PV.on && archCache[id]) return goPage(archCache[id], page);   // 同一份圖：不用重畫
  archId = id;
  $("archSel").value = id;
  const show = d => {
    if (archId !== id || kind === "plan") return;
    plan = null; labels = []; mepTexts = [];
    beamDraw();
    view.textContent = "";
    $("app").classList.remove("noplan");
    $("app").classList.add("archon");
    $("tocBtn").hidden = kind !== "arch";
    setUnit(d.cm || 0);
    for (const [x, y, w, h] of d.pages) el("rect", { x, y, width: w, height: h, class: "page" }, view);
    if (d.img) { archTexts = []; el("image", { href: d.img, width: d.w, height: d.h }, view); }
    else archTexts = drawVec(d, el("g", { class: "arch" }, view), "sh");
    Object.assign(PV, { on: true, w: d.w, h: d.h, area: null });
    quiet(archTexts, () => goPage(d, page));
  };
  if (archCache[id]) return show(archCache[id]);
  showHint("圖載入中…", "大張的圖要幾秒鐘");
  const fail = () => { if (archId === id && kind !== "plan") showHint(...cantRead()); };
  const doc = ARCH_DOCS.find(a => a.id === id);
  if (doc.img) {
    const im = new Image();
    im.onload = () => show(archCache[id] = { ...doc, pages: [[0, 0, doc.w, doc.h]] });
    im.onerror = () => { fail(); window.checkSession?.(); };
    im.src = doc.img;
    return;
  }
  need(`arch/${id}`, d => show(archCache[id] = d), fail);
}

// ---- 向量圖（機電疊圖、整頁圖共用）：線、實心、文字 ----
const TXT = 1.05;                                     // CAD 字高 → SVG 字級
function drawVec(d, parent, cls) {
  for (const [x, y, width, height, href] of d.imgs || []) el("image", { x, y, width, height, href, preserveAspectRatio: "none" }, parent);   // 原圖裡嵌的圖片
  for (const [c, p] of d.fills || []) el("path", { d: p, fill: c, class: cls + "f" }, parent);
  for (const [c, p] of d.strokes || []) el("path", { d: p, stroke: c, class: cls + "l" }, parent);
  const tg = el("g", { class: cls + "t" }, parent), out = [];
  const VA = { b: "alphabetic", m: "central", t: "hanging" }, HA = { s: "start", m: "middle", e: "end" };
  for (const [x, y, h, r, str, c, ha, va, wide] of d.texts || []) {      // wide：這行字在原圖有多寬；正數＝壓窄，負數＝只拉開字距
    const t = el("text", { x, y, "font-size": h * TXT, fill: c, "text-anchor": HA[ha], "dominant-baseline": VA[va] }, tg);
    if (r) t.setAttribute("transform", `rotate(${r} ${x} ${y})`);
    const lines = str.split("\n");
    if (wide) { t.setAttribute("textLength", Math.abs(wide)); t.setAttribute("lengthAdjust", wide < 0 ? "spacing" : "spacingAndGlyphs"); }
    if (lines.length === 1) t.textContent = str;
    else lines.forEach((ln, i) => { const ts = el("tspan", { x, dy: i ? h * 1.6 : 0 }, t); ts.textContent = ln; });
    const far = Math.max(Math.abs(wide || 0), h * TXT * Math.max(...lines.map(l => l.length))) + h * 1.6 * lines.length;
    out.push({ e: t, h, far, at: [x, y, r || 0, lines, ha, va, wide] });      // at：給梁號算字佔的範圍用；far：這行字離定位點最遠多少
  }
  return out;
}
// 整頁的圖有幾千個字，每次縮放瀏覽器都要重排一次會卡：不到 min px 的、不在畫面上的先不排
function seeText(T, V, min) {
  const { k, x, y } = V.cur, { width, height } = V.prev || { width: Infinity, height: Infinity };     // 還沒擺過位置：只看大小
  for (const t of T) {
    const r = t.far * k, u = t.at[0] * k + x, v = t.at[1] * k + y;
    const hide = t.h * TXT * k < min || u + r < 0 || v + r < 0 || u - r > width || v - r > height;
    if (hide !== t.hide) t.e.style.display = (t.hide = hide) ? "none" : "";
  }
}
function quiet(T, fit) {                               // 第一次擺位置時字先藏著，不然會白排一次
  const g = T[0]?.e.parentNode.style || {};
  g.display = "none"; fit(); g.display = "";
}

// 系統說明（昇位圖、說明…）：白紙黑線，在自己的畫面裡縮放
const sheetView = $("sheetView");
let sheetTexts = [];
function loadSheet(sh) {
  sheetView.textContent = ""; sheetTexts = []; SV.on = false;
  $("sheetTitle").textContent = `${sh.group} ${sh.name}`;
  const on = () => SHEETS[sheetIdx] === sh, wait = $("sheetWait");
  wait.textContent = "圖載入中…"; wait.hidden = false;
  need(`sheet/${sh.id}`, d => {
    if (!on()) return;
    wait.hidden = true;
    sheetView.textContent = "";
    for (const [x, y, w, h] of d.pages) el("rect", { x, y, width: w, height: h, class: "page" }, sheetView);
    sheetTexts = drawVec(d, sheetView, "sh");
    Object.assign(SV, { on: true, w: d.w, h: d.h, auto: true });
    quiet(sheetTexts, SV.fit);
  }, () => { if (on()) wait.textContent = cantRead().join("，"); });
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
  Object.assign(PV, { on: true, w: plan.w, h: plan.h, rect: null, area: null });
  setUnit(plan.cm || 0);
  $("toc").hidden = true;
  $("app").classList.remove("noplan");
  $("floorSel").value = idx;
  view.textContent = "";
  for (const [ci, d] of plan.fills) el("path", { d, "data-c": ci, "fill-rule": "evenodd" }, view);
  if (plan.solid) el("path", { d: plan.solid, fill: "#191919" }, view);
  el("path", { d: plan.lines, class: "lines" }, view);
  if (plan.gaps) el("path", { d: plan.gaps, class: "gaps" }, view);
  const lg = el("g", { class: "lab" }, view);
  const zh = plan.labels.some(l => l[4].includes("平方公尺"));
  labels = plan.labels.map(([x, y, s, n, a, r, hw, u]) => {
    const g = el("g", {}, lg);
    const ub = u && el("rect", { class: "ub" }, g), tu = u && el("text", { x, class: "u" }, g);      // 戶號標籤：寫在客廳上面
    if (u) tu.textContent = u;
    const t1 = el("text", { x, class: "n" }, g);
    t1.textContent = n;
    let t2 = null;
    if (a) { t2 = el("text", { x, class: "a" }, g); t2.textContent = a; }
    r = r ?? s * n.length / 1.7;
    return { g, t1, t2, x, y, s, n, a, r, hw: hw ?? r, u, ub, tu, ways: zh && waysOf(a) };
  });
  for (const [x, y, t, rot, size] of plan.notes) {
    const e = el("text", { x, y, class: "note", "font-size": 18, "stroke-width": 3.5 }, lg);
    e.textContent = t;
    if (size) e.dataset.s = size;                       // 指定大小的註記：路名大一點、水箱名稱小一點
    if (rot) e.setAttribute("transform", `rotate(-90 ${x} ${y})`);   // 直的梁：編號順著梁寫
  }
  beamG = el("g", { id: "beams" }, view);             // 梁柱和編號都在管線下面，才不會蓋住管徑、設備圖示
  beamT = el("g", { id: "beamt" }, view);
  mepG = el("g", { id: "mep" }, view);
  beamC = el("g", { id: "beamc" }, view);             // 柱號疊在管線上面：柱子窄，躲不開穿過去的線
  const [name, also] = `${plan.site} ${plan.title}`.split(/(?=（)/);      // also：「（三至七層同圖）」
  $("title").textContent = name;
  if (also) $("title").appendChild(document.createElement("small")).textContent = also;
  $("title").classList.toggle("wide", plan.w > plan.h * 1.4);
  setSys(sys, true);
  paintColors();
  beamDraw();                                         // 先換好左下開關的字，圖才知道要讓多少
  PV.fit();
  spotFit();
}

// ---- 縮放與平移：平面圖、系統說明各有一個畫面，各自縮放拖曳 ----
let active = null;                                    // 鍵盤 +/- 作用在最後碰過的畫面
function makeViewer(svgEl, gEl, onApply) {
  const V = { cur: { k: 1, x: 0, y: 0 }, auto: true, prev: null, w: 1, h: 1, on: false };
  const bounds = () => svgEl.getBoundingClientRect();
  V.fitK = (w = V.w, h = V.h, left = 0, foot = 0) => {
    const r = bounds(), pad = Math.min(r.width, r.height) * 0.04 + 8;
    return Math.min((r.width - left - 2 * pad) / w, (r.height - foot - 2 * pad) / h);
  };
  V.apply = () => {
    if (!V.on) return;
    gEl.setAttribute("transform", `translate(${V.cur.x} ${V.cur.y}) scale(${V.cur.k})`);
    onApply?.(V.cur.k);
  };
  V.fit = () => {                                     // 有 V.rect（目錄選的那一頁）就只放那一頁
    V.auto = true;
    const r = bounds();
    if (!V.on || !r.width || !r.height) return;      // 畫面藏起來時先不算，出現時再置中
    const [bx, by, bw, bh] = V.rect || V.area || [0, 0, V.w, V.h];      // V.area：這個系統有東西畫在底圖外面，全圖要連它一起放
    const put = (left, foot) => {                     // 圖的左邊、下面要空多少
      const k = V.fitK(bw, bh, left, foot);
      V.cur = { k, x: (r.width + left - bw * k) / 2 - bx * k, y: (r.height - foot - bh * k) / 2 - by * k };
    };
    put(0, 0);
    const c = V.corner?.(), k = V.cur.k;
    if (c && (r.width - bw * k) / 2 < c[0] && (r.height + bh * k) / 2 > r.height - c[1]) {      // 左下角的開關會蓋到圖：往上或往右讓，縮太小就不讓
      const [up, right] = [V.fitK(bw, bh, 0, c[1]), V.fitK(bw, bh, c[0])];
      if (Math.max(up, right) > k * 0.6) put(...(up >= right ? [0, c[1]] : [c[0], 0]));
    }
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
  const pts = new Map(); let last = null, lastTap = 0, tap = null, grab = null;
  svgEl.addEventListener("pointerdown", e => {
    active = V;
    svgEl.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    svgEl.classList.add("drag");
    if (pts.size === 1) {
      const now = Date.now(), b = bounds();
      tap = { x: e.clientX, y: e.clientY };
      grab = V.onGrab?.(e.clientX - b.left, e.clientY - b.top) || null;   // 量距離：抓住點拖曳微調
      if (now - lastTap < 300 && !V.onTap) { const r = bounds(); V.zoomAt(2, e.clientX - r.left, e.clientY - r.top); }
      lastTap = now;
    } else { tap = null; grab = null; }
    last = null;
  });
  svgEl.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (tap) {                                        // 手指微微抖動不算拖曳
      if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < (V.onTap ? 8 : 0)) return;
      if (grab) { grab(e.clientX - tap.x, e.clientY - tap.y); return; }
      tap = null;
    }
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
  const up = e => { pts.delete(e.pointerId); last = null; if (!pts.size) { svgEl.classList.remove("drag"); tap = grab = null; } };
  svgEl.addEventListener("pointerup", e => {
    if (tap && V.onTap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8) {
      const b = bounds();
      V.onTap(tap.x - b.left, tap.y - b.top);
    }
    up(e);
  });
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

// ---- 量距離：點兩點顯示公分；點可以拖曳微調。平面圖會自動貼齊牆線、牆角 ----
let measOn = false, meas = [], unitCm = 0, snapPts = null, snapSegs = null;   // unitCm：圖上 1 單位是幾公分，0 = 這張不能量
const SNAP = 10, GRAB = 26;                            // 貼齊、抓點的範圍（螢幕 px）
function snapLoad() {                                  // 牆線的端點和線段，第一次量才整理
  snapPts = []; snapSegs = [];
  for (const sub of (plan?.lines || "").split("M")) {
    const n = sub.trim().split(/[\sLZ,]+/).map(Number);
    for (let i = 0; i + 1 < n.length; i += 2) {
      snapPts.push([n[i], n[i + 1]]);
      if (i) snapSegs.push([n[i - 2], n[i - 1], n[i], n[i + 1]]);
    }
  }
}
function snapTo(x, y) {
  const lim = SNAP / PV.cur.k;
  let best = null, bd = lim * 0.6;                     // 牆角要更靠近才吸，不然貼牆線
  for (const p of snapPts) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = p; } }
  if (best) return [...best, true];
  bd = lim;
  for (const [a, b, c, d] of snapSegs) {
    const vx = c - a, vy = d - b, q = vx * vx + vy * vy;
    if (!q) continue;
    const t = Math.min(1, Math.max(0, ((x - a) * vx + (y - b) * vy) / q)), px = a + t * vx, py = b + t * vy;
    const e = Math.hypot(px - x, py - y);
    if (e < bd) { bd = e; best = [px, py]; }
  }
  return best ? [...best, true] : [x, y, false];
}
const units = () => labels.some(l => l.ways) ? ["公尺", "公分"] : ["m", "cm"];      // 文林段平面圖上的字都用中文
const cmTxt = v => v < 100 ? (Math.round(v * 10) / 10).toFixed(v < 10 ? 1 : 0) : Math.round(v).toString();
function measDraw() {
  const g = $("meas"), { k, x, y } = PV.cur;
  g.textContent = "";
  if (!measOn) return;
  const s = meas.map(p => [p[0] * k + x, p[1] * k + y]);
  if (s.length === 2) {
    const [[ax, ay], [bx, by]] = s, len = Math.hypot(bx - ax, by - ay);
    for (const c of ["mh", "ml"]) el("line", { x1: ax, y1: ay, x2: bx, y2: by, class: c }, g);
    let a = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
    if (a > 90 || a <= -90) a += 180;                  // 字不要倒過來
    const t = el("text", { x: (ax + bx) / 2, y: (ay + by) / 2 - 10, transform: len > 60 ? `rotate(${a} ${(ax + bx) / 2} ${(ay + by) / 2})` : "" }, g);
    t.textContent = `${cmTxt(measLen()[0])} ${units()[1]}`;
  }
  s.forEach(([px, py], i) => {
    el("circle", { cx: px, cy: py, r: 11, class: "mr" }, g);
    el("path", { d: `M${px - 11} ${py}H${px + 11}M${px} ${py - 11}V${py + 11}`, class: meas[i][2] ? "mx on" : "mx" }, g);
  });
}
function measLen() {
  const [a, b] = meas, dx = Math.abs(a[0] - b[0]) * unitCm, dy = Math.abs(a[1] - b[1]) * unitCm;
  return [Math.hypot(dx, dy), dx, dy];
}
function measInfo() {
  $("measBar").hidden = !measOn;
  $("measBtn").setAttribute("aria-pressed", measOn);
  $("measClr").hidden = !meas.length;
  if (!measOn) return;
  if (meas.length < 2) { $("measTxt").textContent = meas.length ? "再點第二點" : "點第一點"; return; }
  const [d, dx, dy] = measLen(), [big, small] = units();
  $("measTxt").textContent = `${cmTxt(d)} ${small}` + (d >= 100 ? `（${(d / 100).toFixed(2)} ${big}）` : "") +
    (Math.min(dx, dy) >= 0.5 ? `　橫 ${cmTxt(dx)}・直 ${cmTxt(dy)}` : "");
}
function setMeas(on) {
  measOn = on && unitCm > 0; meas = [];
  if (measOn && !snapPts) snapLoad();
  PV.onTap = measOn ? (sx, sy) => {
    if (meas.length === 2) meas = [];                  // 量完再點就是量下一段
    meas.push(snapTo((sx - PV.cur.x) / PV.cur.k, (sy - PV.cur.y) / PV.cur.k));
    measInfo(); measDraw();
  } : null;
  PV.onGrab = measOn ? (sx, sy) => {
    const at = meas.map(p => Math.hypot(p[0] * PV.cur.k + PV.cur.x - sx, p[1] * PV.cur.k + PV.cur.y - sy));
    const i = at.indexOf(Math.min(...at));
    if (i < 0 || at[i] > GRAB) return null;
    const p0 = meas[i];
    return (dx, dy) => { meas[i] = snapTo(p0[0] + dx / PV.cur.k, p0[1] + dy / PV.cur.k); measInfo(); measDraw(); };
  } : null;
  measInfo(); measDraw();
  if (!measOn && PV.auto && !$("beamBar").hidden) PV.fit();     // 手機量距離時收起來的梁柱開關回來了：圖再讓位
}
function setUnit(cm) {                                 // 換圖：重設比例，量到一半的清掉
  unitCm = cm; snapPts = snapSegs = null;
  $("measBtn").hidden = !cm;
  setMeas(measOn);
}
$("measBtn").onclick = () => setMeas(!measOn);
$("measClr").onclick = () => { meas = []; measInfo(); measDraw(); };
$("measEnd").onclick = () => setMeas(false);

// 面積用中文單位的圖（文林段）：一行放不下就拆成兩、三行，還是放不下才只留名稱
const em = t => [...t].reduce((n, c) => n + (c > "\u2e7f" ? 1 : c === " " || c === "." ? 0.3 : 0.56), 0);
function waysOf(a) {
  const two = a.split("  ");
  const all = [[two.join(" ")], two, two.flatMap(t => t.endsWith(" 平方公尺") ? [t.slice(0, -5), "平方公尺"] : [t])];
  return a ? all.filter((w, i) => !i || w.length > all[i - 1].length).map(rows => ({ rows, em: Math.max(...rows.map(em)) })) : [];
}
function fitLabel(L, k) {
  const W = 2 * L.hw * k * 0.85, H = 2 * L.r * k * 0.85;   // 房間在標字那裡可用的寬、高 px
  const f0 = Math.min(W / Math.max(L.n.length, 2), Math.max(L.s * k, 13)), top = L.u ? 2.45 : 1;      // top：室名那幾行的高度，有戶號的多一行
  let best = null;
  if (mode === "both") for (const way of L.ways) {
    const f2 = Math.min(f0 * 0.72, W / way.em), high = 1.4 + 1.2 * (way.rows.length - 1);
    const q = Math.min(1, H / (top * f0 + high * f2));
    if (f0 * q >= 8 && f2 * q >= 7 && (!best || f2 * q > best.f2 * 1.08)) best = { f: f0 * q, f2: f2 * q, high, way };
  }
  const f = best ? best.f : Math.min(f0, H / top), show = named() && f >= 8;
  const y = L.y + ((top - 1) * f - (best ? best.high * best.f2 : 0)) / 2 / k;
  if (L.u) {                                            // 縮小到放不下室名時，還是看得到哪一戶
    const w = em(L.u) + 0.7, fu = show ? f : named() ? Math.min(13, W / 0.85 / w, H / 0.85 / 1.25) : 0, cy = show ? y - f * 1.325 / k : L.y;
    L.ub.style.display = L.tu.style.display = fu >= 8 ? "" : "none";
    L.t1.style.display = show ? "" : "none";
    if (!show && L.t2) L.t2.style.display = "none";
    for (const [a, v] of Object.entries({ x: L.x - w * fu / 2 / k, y: cy - fu * 0.625 / k, width: w * fu / k, height: fu * 1.25 / k, rx: fu * 0.4 / k })) L.ub.setAttribute(a, v);
    L.tu.setAttribute("font-size", fu / k); L.tu.setAttribute("y", cy);
    L.g.style.display = fu >= 8 ? "" : "none";
  } else L.g.style.display = show ? "" : "none";
  if (!show) return;
  L.t1.setAttribute("font-size", f / k);
  L.t1.setAttribute("stroke-width", f * 0.2 / k);
  L.t1.setAttribute("y", y);
  if (!L.t2) return;
  L.t2.style.display = best ? "" : "none";
  if (!best) return;
  if (L.way !== best.way) {
    L.way = best.way; L.t2.textContent = "";
    for (const row of L.way.rows) el("tspan", { x: L.x }, L.t2).textContent = row;
  }
  L.t2.setAttribute("font-size", best.f2 / k);
  L.t2.setAttribute("stroke-width", best.f2 * 0.2 / k);
  [...L.t2.children].forEach((t, i) => t.setAttribute("y", y + (f * 0.5 + best.f2 * (0.9 + 1.2 * i)) / k));
}

// 平面圖：字的大小跟著縮放
function planApply(k) {
  seeText(archTexts, PV, 2.5);
  measDraw();
  spotDraw();
  if (archId) archTitle(k);
  // 太小看不清楚的字先藏起來，放大後再出現
  // 字的大小跟著房間：縮小時至少維持 13px 好讀，但不超出房間；房間太小放不下就先藏起來
  for (const L of labels) {
    if (L.ways) { fitLabel(L, k); continue; }
    const room = 2 * L.hw * k * 0.85;                     // 房間在標字那一列可用的寬度 px（窄長房間看寬度）
    const tall = 2 * L.r * k * 0.8 / (L.a && mode === "both" ? 1.9 : 1);   // 字也不能比房間高
    const f = Math.min(room / Math.max(L.n.length, 2), tall, Math.max(L.s * k, 13));
    const show = named() && f >= 8;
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
  beamFit(k);                                         // 房間的字放好了才放梁號：梁號要讓開面積
  const nf = plan?.tags ? Math.max(18, 10 / k) : 18;     // 梁號、柱號等編號：縮小看也維持 10px，不藏
  view.querySelectorAll(".note").forEach(e => {
    const f = +e.dataset.s || nf;
    e.style.display = !named() || f * k < 7 ? "none" : "";
    e.setAttribute("font-size", f); e.setAttribute("stroke-width", f / 5);
  });
  for (const T of mepTexts) T.e.style.display = (T.big || T.h) * TXT * k < 4 ? "none" : "";
  // 比例尺：挑一個在畫面上 60–140px 的整數長度
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
  const m = steps.find(v => v * 100 * k >= 60) ?? 50;
  $("scaleBar").style.width = `${m * 100 * k}px`;
  const [big, small] = units();
  $("scaleTxt").textContent = m < 1 ? `${m * 100} ${small}` : `${m} ${big}`;
}
const PV = makeViewer(svg, view, planApply);
const SV = makeViewer($("sheet"), sheetView, () => seeText(sheetTexts, SV, 1.5));
active = PV;
$("zin").onclick = () => PV.zoomC(1.6);
$("zout").onclick = () => PV.zoomC(1 / 1.6);
PV.fitAll = () => { PV.rect = null; PV.fit(); spotFit(); };
$("zfit").onclick = PV.fitAll;
$("szin").onclick = () => SV.zoomC(1.6);
$("szout").onclick = () => SV.zoomC(1 / 1.6);
$("szfit").onclick = () => SV.fit();
let prev = null;
addEventListener("keydown", e => {
  if (!$("home").hidden) return;
  if (kind === "qty") { if (e.key === "Escape") qtyBack(); return; }
  if (e.key === "+" || e.key === "=") active.zoomC(1.4);
  else if (e.key === "-") active.zoomC(1 / 1.4);
  else if (e.key === "0") (active.fitAll || active.fit)();
  else if (e.key === "Escape") { if (!$("toc").hidden && archId) $("toc").hidden = true; else if (measOn) setMeas(false); else qtyBack(); }
});

// ---- 系統說明與視窗分割 ----
let split = store.get("split", "off"), sheetIdx = "";
let qOn = false;                                       // 設備清單開著：跟系統說明用同一塊，一次只開一個
function layout() {
  const has = sheetIdx !== "";
  // 沒分割也先分一半給清單；直拿的手機左右分割太窄，清單改放下面。都不改存起來的設定
  const sp = qOn && (split === "off" || split === "lr" && innerWidth < 640) ? (innerWidth > innerHeight ? "lr" : "tb") : split;
  $("panes").className = (sp !== "off" ? `split-${sp}` : "") + (qOn ? " ql" : "");
  $("stage").hidden = sp === "off" && has;             // 不分割時，選了系統說明就整頁看說明
  $("stage2").hidden = sp === "off" && !has;
  $("sheetHint").hidden = has || qOn;
  $("zoom2").hidden = !has;
  $("sheetClose").hidden = !has;
  $("sheetSel").classList.toggle("on", has);
  $("splitSel").classList.toggle("on", sp !== "off");
  $("splitSel").value = sp;
}
function setSheet(v) {
  sheetIdx = v === "" ? "" : +v;
  if (sheetIdx !== "" && qOn) { qOn = false; qList(); }
  $("sheetSel").value = v;
  if (sheetIdx === "") { SV.on = false; sheetView.textContent = ""; $("sheetTitle").textContent = ""; $("sheetWait").hidden = true; }
  layout();
  if (sheetIdx !== "") loadSheet(SHEETS[sheetIdx]);
}
$("sheetSel").onchange = e => setSheet(e.target.value);
$("sheetClose").onclick = () => setSheet("");
$("splitSel").onchange = e => {
  split = e.target.value; store.set("split", split);
  if (split === "off" && qOn) qOpen(false); else layout();
};
addEventListener("resize", () => { if (qOn) layout(); });
layout();

// ---- 控制列 ----
const MODES = [["both", "面積＋名稱"], ["name", "隱藏面積", "只看房間名稱"],
               ["base", "底圖隱藏", "房間名稱、面積都不顯示，系統的字還在"]];
function modeLabel() {                                // 按鈕上寫目前的顯示方式；迴路隱藏開著就多寫一行
  $("modeBtn").textContent = MODES.find(x => x[0] === mode)[1];
  if (noWire) $("modeBtn").appendChild(document.createElement("small")).textContent = "迴路隱藏";
}
function setMode(m) {
  mode = MODES.some(x => x[0] === m) ? m : "both"; store.set("mode", mode);
  modeLabel();
  PV.apply();
}
function setWire(hide) {
  noWire = hide; store.set("wire", hide ? "0" : "1");
  view.classList.toggle("nowire", hide);
  modeLabel();
  PV.apply();                                         // 線的字藏起來了，梁號可以重新放
  sysMsg(hide && sys === "none" ? "先從上方選一個系統，再看迴路隱藏的效果" : null);
}
function openModeMenu() {
  const menu = $("modeMenu"), box = menu.firstElementChild, at = $("modeBtn").getBoundingClientRect();
  box.textContent = "";
  const add = (role, on, t, sub, fn) => {
    const b = document.createElement("button"), s = document.createElement("span");
    b.setAttribute("role", role); b.setAttribute("aria-checked", on);
    s.textContent = t;
    if (sub) s.appendChild(document.createElement("small")).textContent = sub;
    b.append(document.createElement("i"), s);
    b.onclick = fn;                                   // 點完由外層的 onclick 關掉選單
    box.appendChild(b);
  };
  for (const [v, t, sub] of MODES) add("menuitemradio", v === mode, t, sub, () => setMode(v));
  box.appendChild(document.createElement("hr"));
  add("menuitemcheckbox", noWire, "迴路隱藏", "只留插座、燈具等圖示", () => setWire(!noWire));
  menu.hidden = false;
  $("modeBtn").setAttribute("aria-expanded", "true");
  box.style.left = `${Math.max(8, Math.min(at.left, innerWidth - box.offsetWidth - 8))}px`;
  box.style.bottom = `${innerHeight - at.top + 6}px`;
  box.style.maxHeight = `${at.top - 14}px`;
  box.querySelector("[aria-checked=true]").focus();
}
function closeModeMenu() {
  if ($("modeMenu").hidden) return;
  $("modeMenu").hidden = true;
  $("modeBtn").setAttribute("aria-expanded", "false");
  $("modeBtn").focus();
}
$("modeBtn").onclick = openModeMenu;
$("modeMenu").onclick = closeModeMenu;                // 點選單外面也是關掉
$("modeMenu").onkeydown = e => {
  const all = [...$("modeMenu").querySelectorAll("button")], i = all.indexOf(document.activeElement);
  const go = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
  if (go != null) { all.at(go % all.length).focus(); e.preventDefault(); }
  else if (e.key === "Escape" || e.key === "Tab") { closeModeMenu(); e.preventDefault(); }
  e.stopPropagation();
};
addEventListener("resize", closeModeMenu);
// 機電系統：線路和圖示另外套在底圖上
const SYS = { none: "無（全關）", light: "電氣－照明", power: "電氣－插座", weak: "弱電", cctv: "監控", water: "給水", drain: "排水", gas: "瓦斯", fire: "消防", spk: "消防－撒水", vent: "通風", pit: "筏基人孔" };
const siteHas = (s, k) => s.items.some(i => plans[i].mep?.[k] != null);
const sysOf = s => Object.keys(SYS).filter(k => k !== "none" && (siteHas(s, k) || !["cctv", "gas", "spk", "pit"].includes(k)));      // 監控、瓦斯、撒水、筏基人孔：有這種圖的工地才列
const mepFile = (p, s) => `mep/${p.id.split("-")[0]}.${s}`;
const mepOf = (p, s) => got[mepFile(p, s)]?.[p.mep?.[s]];      // plan.mep[系統]：這一層是檔裡的第幾張
let sys = store.get("sys", "none"), noteTimer = 0;
$("floorSel").onchange = e => load(+e.target.value);
let mepG = null, mepTexts = [];
function drawMep() {
  if (!plan || !mepG) return;
  mepG.textContent = "";
  mepTexts = [];
  const p = plan, s = sys, d = mepOf(p, s);
  view.classList.toggle("mepon", !!d);
  view.classList.toggle("halo", !!d?.halo);
  if (p.mep?.[s] != null && !got[mepFile(p, s)]) {     // 這個系統的圖還沒載入：載好再畫
    const on = () => plan === p && sys === s;
    need(mepFile(p, s), () => { if (on()) setSys(s); }, () => { if (on()) sysMsg(cantRead().join("，")); });
  }
  if (d) {                                            // 迴路（線、箭頭、線徑）自己一組在下面，圖示在上面
    const w = d.wire ? drawVec(d.wire, el("g", { class: "mepw" }, mepG), "mep") : [];
    mepTexts = [...w, ...drawVec(d, mepG, "mep")];
    pairUp(mepTexts);
  }
  paintColors();
  const area = d?.ext || null, same = String(area) === String(PV.area);
  PV.area = area;
  if (!same && PV.auto && !PV.rect) PV.fit(); else PV.apply();      // 還沒自己縮放過的，跟著調整全圖
}
function pairUp(T) {                                   // 分數的小字跟旁邊的大字一起出現、一起藏：1¼" 只剩 1" 會看錯管徑
  const big = T.filter(t => /\d/.test(t.e.textContent));
  for (const t of T) {
    if (!/^[\d/]{1,5}"?$/.test(t.e.textContent)) continue;
    const near = big.filter(b => b.h > t.h * 1.15 && b.at[2] === t.at[2] && Math.hypot(b.at[0] - t.at[0], b.at[1] - t.at[1]) < b.h * 1.8);
    if (near.length) t.big = Math.max(...near.map(b => b.h));
  }
}
function setSys(s, quiet) {
  sys = SYS[s] ? s : "none"; store.set("sys", sys);
  $("sysSel").value = sys;
  drawMep();
  if (!quiet) beamDraw();
  qList();
  if (!quiet) spotFit();
  sysMsg(null, quiet);
}
function sysMsg(t, quiet) {                           // 圖上方的短訊息：選了系統卻看不到東西時，說明原因
  const note = $("sysNote"), d = plan && mepOf(plan, sys);
  const has = p => p && (p.strokes.length || p.fills.length || p.texts.length);
  if (!t && plan && sys !== "none") {
    if (!d) t = plan.mep?.[sys] != null ? "圖載入中…" : quiet ? "" : siteHas(site, sys) ? `${plan.floor} 沒有${SYS[sys]}圖` : `${plan.floor} 的${SYS[sys]}圖還沒套上`;
    else if (!has(d) && !has(d.wire)) t = `${plan.floor} 的圖上沒有${SYS[sys]}`;
    else if (noWire && !has(d)) t = `${plan.floor} 的${SYS[sys]}只有迴路，沒有圖示`;
  }
  clearTimeout(noteTimer);
  note.hidden = !t;
  if (!t) return;
  note.textContent = t;
  if (t !== "圖載入中…") noteTimer = setTimeout(() => note.hidden = true, 2500);      // 載入中：載好（或讀不到）才換掉
}
$("sysSel").onchange = e => {
  qSys = e.target.value;
  if (kind === "qty") {
    if (qSys !== "none") store.set("sys", sys = qSys);   // 看「全部系統」時，平面圖原本開的系統不動
    qPick = null; qView = "tab"; qPos = [0, 0];
    qDraw();
    return;
  }
  setLeg(false); setSys(qSys);
};

// ---- 設備數量：全棟總表 → 長條圖 → 跳到那一層（圈出位置＋那一層的清單），三個畫面用同一份數字 ----
// 名稱和小圖示在 MEP_QTY，每一層的位置在 plan.qty[系統]（tools/mep_overlay.py 照圖面上的符號數出來的）
const QTY = window.MEP_QTY || {};                      // {工地: {系統: [{t 名稱, s 圖例上的全名, note 提醒, same 哪個系統也有畫, 小圖示…}]}}
const qtyOpt = $("kindSel").querySelector("[value=qty]"), qWide = matchMedia("(min-width:900px)");   // 寬螢幕：總表和長條圖並排
let qSys = sys, qPick = null, qView = "tab", qFrom = "";   // 總表看哪個系統（none＝全部）、選到的設備 {s, i}、總表或長條圖、從哪個畫面跳到圖上
let qRowsNow = [], qCols = [], qPos = [0, 0], qHinted = false, spots = [];
const qItems = s => QTY[site?.name]?.[s] || [];
const qAt = (p, s, i) => p.qty?.[s]?.[i] || [];        // [[中心 x, 中心 y, 寬, 高, 這個符號代表幾台（沒寫就是 1）], ...]
const qNum = (p, s, i) => qAt(p, s, i).reduce((n, q) => n + (q[4] ?? 1), 0);
const qIs = (s, i) => qPick?.s === s && qPick.i === i;
const qBare = t => t.replace(/[\s()（）]/g, "");
const qSpec = it => [qBare(it.s) !== qBare(it.t) && it.s, it.note && `※ ${it.note}`].filter(Boolean).join("\n");   // 圖例上的全名（跟名稱一樣就不重複寫）、提醒
const mk = (t, props, ...kids) => { const e = Object.assign(document.createElement(t), props); e.append(...kids); return e; };
function qName(it, ...more) {                          // 名稱：括號裡的用途小一點，放不下就整段換行
  const [a, b] = it.t.split(/(?=（)/);
  return mk("span", {}, a, ...(b ? [mk("span", { className: "qp", textContent: b })] : []), ...more);
}
function qIcon(it) {                                   // 小圖示：照比例縮成 26px
  const f = 26 / Math.max(it.w, it.h), s = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${it.w} ${it.h}`, width: it.w * f, height: it.h * f })) s.setAttribute(k, v);
  drawVec(it, s, "sym");
  return mk("i", { className: "qi" }, s);
}
function qDraw() {                                     // 全棟總表：每種設備一列、每層一欄，多的排前面
  const all = qSys === "none", tb = mk("tbody"), notes = new Map(), groups = [];
  for (const s in SYS) {
    if (all ? !qItems(s).length : s !== qSys) continue;
    const rows = qItems(s).map((it, i) => {
      const n = site.items.map(x => qNum(plans[x], s, i));
      return { s, i, it, n, sum: n.reduce((a, b) => a + b, 0) };
    });
    groups.push([s, rows.filter(r => !all || !r.it.same).sort((a, b) => b.sum - a.sum)]);
    if (all) for (const r of rows) if (r.it.same) {    // 全部一起看時，兩張圖都有畫的只列一次
      const k = `在${SYS[s]}圖也有畫，是同一批，只列在${SYS[r.it.same]}`;
      notes.set(k, [...(notes.get(k) || []), r.it.t]);
    }
  }
  qRowsNow = groups.flatMap(g => g[1]);
  qCols = site.items.map((x, c) => c).filter(c => qRowsNow.some(r => r.n[c]));     // 這個系統整層都沒有的樓層不列
  if (!qRowsNow.some(r => qIs(r.s, r.i))) qPick = qWide.matches && qRowsNow[0] ? { s: qRowsNow[0].s, i: qRowsNow[0].i } : null;
  const flo = c => plans[site.items[c]].floor, span = qCols.length + 2;
  const sel = $("qSel"); sel.textContent = "";
  for (const [s, rows] of groups) {
    if (all) tb.append(mk("tr", { className: "sec" }, mk("td", { colSpan: span }, mk("div", { textContent: SYS[s] }))));
    const og = all ? sel.appendChild(mk("optgroup", { label: SYS[s] })) : sel;
    for (const r of rows) {
      const name = mk("button", { className: "qn" }, qIcon(r.it), qName(r.it, ...(r.it.note ? [mk("em", { textContent: "※" })] : [])));
      if (r.it.note) notes.set(r.it.note, [...(notes.get(r.it.note) || []), r.it.t]);
      const sum = mk("button", { textContent: r.sum, ariaLabel: `${r.it.t} 全棟 ${r.sum} 個` });
      name.q = sum.q = [r];
      r.tr = mk("tr", {}, mk("th", { scope: "row" }, name), mk("td", {}, sum), ...qCols.map(c => {
        if (!r.n[c]) return mk("td", { textContent: "–" });
        const b = mk("button", { textContent: r.n[c], ariaLabel: `${flo(c)} ${r.it.t} ${r.n[c]} 個` });
        b.q = [r, site.items[c]];
        return mk("td", {}, b);
      }));
      tb.append(r.tr);
      og.appendChild(mk("option", { value: `${r.s}.${r.i}`, textContent: r.it.t }));
    }
  }
  const one = qShare(groups.map(g => g[0]).filter(s => qItems(s).length)).map(t => `${t} 共用一張圖，`).join("");
  const foot = mk("div", {}, ...[...notes].map(([t, names]) => mk("p", { textContent: `※ ${names.join("、")}：${t}` })),
    mk("p", { textContent: "數量是照圖面上的符號一個一個數的，只算個數，不算管線長度。" + (one && one + "每層都有算。") }));
  $("qtyTab").replaceChildren(mk("table", {},
    mk("thead", {}, mk("tr", {}, ...["設備", "合計", ...qCols.map(flo)].map(t => mk("th", { scope: "col", textContent: t })))),
    tb, mk("tfoot", {}, mk("tr", {}, mk("td", { colSpan: span }, foot)))));
  qShow(qView);
}
function qShare(ss) {                                  // 這幾個系統都用同一張圖的樓層：["3F～7F", …]
  const m = new Map();
  site.items.forEach((x, j) => {
    const p = plans[x], k = [p.ref ?? x, ...ss.map(s => p.mep?.[s])].join();
    if (ss.some(s => p.mep?.[s] != null)) m.set(k, [...m.get(k) || [], j]);
  });
  const f = j => plans[site.items[j]].floor;
  return [...m.values()].filter(a => a.length > 1).map(a => {
    const runs = [];                                   // 連著三層以上寫「～」
    for (const j of a) if (runs.at(-1)?.at(-1) === j - 1) runs.at(-1).push(j); else runs.push([j]);
    return runs.map(r => r.length > 2 ? `${f(r[0])}～${f(r.at(-1))}` : r.map(f).join("、")).join("、");
  });
}
function qShow(v) {                                    // 切換總表／長條圖（寬螢幕兩個都在）
  qView = qPick ? v : "tab";
  $("qty").dataset.v = qView;
  for (const r of qRowsNow) r.tr.classList.toggle("on", qIs(r.s, r.i));
  if (qPick) qBars();
  const t = $("qtyTab");
  t.scrollTo(...qPos);
  $("qHint").textContent = t.scrollWidth > t.clientWidth + 4 ? "點數字看位置，往左滑看更多樓層" : "點數字，跳到那一層看位置";
  $("qHint").hidden = qHinted;
}
function qBars() {                                     // 長條圖：頂樓在上、筏基在下，跟建築物一樣
  const r = qRowsNow.find(r => qIs(r.s, r.i)), max = Math.max(...r.n);
  $("qSelIcon").replaceChildren(qIcon(r.it));
  $("qSel").value = `${r.s}.${r.i}`;
  $("qSpec").textContent = qSpec(r.it);
  $("qSum").textContent = r.sum;
  $("qBars").replaceChildren(...[...qCols].reverse().map(c => {
    const bar = mk("i"), n = r.n[c], x = site.items[c];
    bar.style.width = `${n / max * 80}%`;
    return mk("button", { disabled: !n, ariaLabel: `${plans[x].floor} ${n} 個`, onclick: () => qJump(r, x) },
      mk("span", { textContent: plans[x].floor }), mk("div", {}, ...(n ? [bar] : []), mk("b", { textContent: n })));
  }));
}
function qJump(r, x) {                                 // 跳到那一層：圈出位置，下半部列出這一層的設備
  qPick = { s: r.s, i: r.i }; qFrom = qWide.matches ? "tab" : qView; qHinted = true;
  sys = r.s; store.set("sys", sys);
  setSheet("");
  qOn = true; curIdx = x;
  setKind("plan");
}
$("qtyTab").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  const [r, x] = b.q;
  if (x != null) return qJump(r, x);
  qPick = { s: r.s, i: r.i };
  if (!qWide.matches) $("qtyBar").scrollTop = 0;
  qShow("bar");
};
$("qtyTab").onscroll = e => {
  const t = e.target;
  if (!t.clientWidth) return;                          // 藏起來時的歸零不算
  qPos = [t.scrollLeft, t.scrollTop];
  if (t.scrollLeft > 8) { qHinted = true; $("qHint").hidden = true; }
};
$("qSel").onchange = e => { const [s, i] = e.target.value.split("."); qPick = { s, i: +i }; qShow("bar"); };
$("qTabBtn").onclick = () => qShow("tab");
qWide.onchange = () => { if (kind === "qty") qDraw(); };

function qList() {                                     // 圖上清單：這一層、這個系統有哪些設備，選到的圈出來
  const can = kind === "plan" && plan && !!QTY[plan.site];
  if (!can) qOn = false;
  $("qtyBtn").hidden = !can;
  $("qtyBtn").setAttribute("aria-pressed", qOn);
  $("qlist").hidden = !qOn;
  const list = s => qItems(s).map((it, i) => ({ it, i, n: qNum(plan, s, i) })).filter(r => r.n).sort((a, b) => b.n - a.n);
  const total = rows => rows.reduce((a, r) => a + r.n, 0), rows = qOn ? list(sys) : [];
  spots = rows.some(r => qIs(sys, r.i)) ? qAt(plan, sys, qPick.i) : [];
  spotDraw();
  if (!qOn) return;
  $("qlHead").textContent = `${plan.floor} ${sys === "none" ? "設備數量" : SYS[sys]}`;
  $("qlSum").textContent = rows.length ? `共 ${total(rows)} 個` : "";
  if (sys === "none") {                                // 還沒選系統：直接在清單裡挑
    const all = Object.keys(SYS).map(s => [s, list(s)]).filter(([, a]) => a.length);
    $("qlSum").textContent = "選一個系統";
    $("qlRows").replaceChildren(...all.map(([s, a]) =>
      mk("button", { onclick: () => { qSys = s; setLeg(false); setSys(s); } }, qIcon(a[0].it), mk("span", { textContent: SYS[s] }), mk("b", { textContent: total(a) }))));
    return;
  }
  $("qlRows").replaceChildren(...rows.map(r => {
    const on = qIs(sys, r.i), b = mk("button", { className: on ? "on" : "", onclick: () => {
      qPick = on ? null : { s: sys, i: r.i };          // 再點一次就不圈
      const top = $("qlRows").scrollTop;
      qList();
      $("qlRows").scrollTop = top;
      $("qlRows").querySelector(".on")?.scrollIntoView({ block: "nearest" });      // 備註展開後超出下緣：捲到整段看得到
      spotFit();
    } }, qIcon(r.it), qName(r.it, mk("small", { textContent: qSpec(r.it) })), mk("b", { textContent: r.n }));
    b.setAttribute("aria-pressed", on);
    return b;
  }));
  if (!rows.length) $("qlRows").append(mk("p", { textContent: `${plan.floor} 的${SYS[sys]}圖上沒有設備` }));
  $("qlRows").scrollTop = 0;
  $("qlRows").querySelector(".on")?.scrollIntoView({ block: "nearest" });
}
function qOpen(on) {                                   // 開關圖上清單
  qOn = on; qFrom = "";
  if (on && sheetIdx !== "") setSheet(""); else layout();
  qList();
  spotFit();
}
$("qtyBtn").onclick = () => qOpen(!qOn);
$("qlClose").onclick = () => qOpen(false);
$("qlAll").onclick = () => { qView = "tab"; setKind("qty"); };
function qtyBack() {                                   // 返回鍵、Esc：清單 → 從哪來回哪去，長條圖 → 總表；都沒有就回 false
  if (kind === "qty") {
    if (qView === "tab" || qWide.matches) return false;
    qShow("tab");
    return true;
  }
  if (!qOn) return false;
  if (qFrom) { qView = qFrom; setKind("qty"); } else qOpen(false);
  return true;
}
window.qtyBack = qtyBack;
function spotDraw() {                                  // 圈出位置：圈的粗細、大小照螢幕算，縮小也看得到
  const g = $("spots"), { k, x, y } = PV.cur;
  g.textContent = "";
  if (!spots.length) return;
  const many = spots.length > 10;                      // 很多個時圈小一點、細一點，才不會糊在一起
  g.setAttribute("class", many ? "many" : "");
  const d = spots.map(([u, v, w, h]) => {
    const r = Math.max(many ? 8 : 11, Math.max(w, h) * k / 2 + (many ? 3 : 5));
    return `M${u * k + x - r} ${v * k + y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  }).join("");
  el("path", { d }, g); el("path", { d }, g);          // 白邊在下、橘圈在上
}
function spotFit() {                                   // 有圈在畫面外（放大中，或設備在建築物外面）就縮到全部看得到
  if (kind !== "plan" || !plan) return;
  const b = svg.getBoundingClientRect(), { k, x, y } = PV.cur, m = 60;
  const us = spots.flatMap(s => [s[0] - m, s[0] + m]), vs = spots.flatMap(s => [s[1] - m, s[1] + m]);
  const x0 = Math.min(0, ...us), y0 = Math.min(0, ...vs), x1 = Math.max(plan.w, ...us), y1 = Math.max(plan.h, ...vs);
  const rect = x0 < 0 || y0 < 0 || x1 > plan.w || y1 > plan.h ? [x0, y0, x1 - x0, y1 - y0] : null;   // 都在圖裡就用整張圖
  if ((rect || !PV.rect) && spots.every(([u, v]) => u * k + x > 12 && v * k + y > 12 && u * k + x < b.width - 12 && v * k + y < b.height - 12)) return;
  PV.rect = rect;
  PV.fit();
}
// ---- 梁柱套圖：「梁柱」按鈕連按：有字 → 沒字 → 關掉；頭上的梁（上一層樓板）、腳下的梁（這一層樓板）分開開關 ----
// 資料由 tools/beam_overlay.py 從結構平面圖（S1）做出來，編號、尺寸跟梁配筋圖逐根核對過
const BEAM = window.BEAM_INFO || {};                   // {工地: {side: {系統: {"*" 或樓層: 先開哪一邊}}}}
let beamOn = { 1: 1, 2: 2 }[store.get("beam", "")] || 0;                     // 0 關、1 有字、2 沒字
let beamWant = null;                                   // 自己切過的 {over, under}；null＝照系統決定
let beamG = null, beamT = null, beamC = null, beamTx = [], beamInk = null, beamKey = "";
const beamText = () => beamOn === 1;
const beamPen = document.createElement("canvas").getContext("2d"), beamPenW = new Map();
const beamEm = (t, bold) => {                          // 一串字的寬是字級的幾倍：實際量（每支手機的字型不一樣）
  const key = bold + t;
  if (!beamPenW.has(key)) { beamPen.font = `${bold} 100px ${getComputedStyle(svg).fontFamily}`; beamPenW.set(key, beamPen.measureText(t).width / 100); }
  return beamPenW.get(key);
};
const pipeBox = ({ e, h, at: [x, y, r, lines, ha, va, wide] }) => {      // 管線的一段字佔的範圍 [左, 上, 右, 下]
  const f = h * TXT, W = wide ? Math.abs(wide) : Math.max(...lines.map(t => beamEm(t, 600))) * f, H = f + (lines.length - 1) * h * 1.6, c = Math.cos(r * Math.PI / 180), s = Math.sin(r * Math.PI / 180);
  const x0 = ha === "e" ? -W : ha === "m" ? -W / 2 : 0, y0 = va === "t" ? 0 : va === "m" ? -f / 2 : -f * 0.85;
  const P = [[x0, y0], [x0 + W, y0], [x0 + W, y0 + H], [x0, y0 + H]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
  return Object.assign([0, 1].map(j => Math.min(...P.map(q => q[j]))).concat([0, 1].map(j => Math.max(...P.map(q => q[j])))), { h, wire: !!e.closest(".mepw") });
};
const beamBox = (x, y, a, w, h) => {                   // 字佔的範圍，差不多一個字一格 [左, 上, 右, 下]；a 角度、w 整串寬、h 字高
  const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), u = Math.abs(c), v = Math.abs(s), n = Math.max(1, Math.round(w / h * 1.3));
  const X = (w / n * u + h * v) / 2, Y = (w / n * v + h * u) / 2;
  return Array.from({ length: n }, (_, i) => { const d = ((i + 0.5) / n - 0.5) * w; return [x + d * c - X, y + d * s - Y, x + d * c + X, y + d * s + Y]; });
};
const beamHit = (S, L) => Math.max(...S.map(a => L.reduce((n, b) => n + Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), 0) / (a[2] - a[0]) / (a[3] - a[1])));   // 被蓋最多的那個字，蓋掉幾成
const beamNear = (L, r) => L.filter(b => b[0] < r[2] && b[2] > r[0] && b[1] < r[3] && b[3] > r[1]);
function inkMap() {                                    // 管線、圖示畫在哪裡：一格 4 公分，存累加值，查一塊被畫滿幾成只要 4 個數字
  const W = Math.ceil(plan.w / 4), H = Math.ceil(plan.h / 4), N = W + 1, I = new Float64Array(N * (H + 1)), c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.scale(0.25, 0.25); g.lineWidth = 5;
  for (const e of mepG.querySelectorAll(noWire ? ":scope>path" : "path")) { const p = new Path2D(e.getAttribute("d")); e.classList.contains("mepf") ? g.fill(p) : g.stroke(p); }
  const A = g.getImageData(0, 0, W, H).data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) I[(y + 1) * N + x + 1] = A[(y * W + x) * 4 + 3] / 255 + I[y * N + x + 1] + I[(y + 1) * N + x] - I[y * N + x];
  const at = (x, y) => I[Math.min(H, Math.max(0, Math.round(y / 4))) * N + Math.min(W, Math.max(0, Math.round(x / 4)))];
  return { wire: noWire, of: ([x0, y0, x1, y1]) => (at(x1, y1) - at(x0, y1) - at(x1, y0) + at(x0, y0)) * 16 / (x1 - x0) / (y1 - y0) };
}
const roomText = () => labels.filter(L => L.g.style.display !== "none").flatMap(L => [L.t1, ...(L.t2 && L.t2.style.display !== "none" ? L.t2.children : [])].flatMap(t => {
  const s = t.textContent, b = t === L.t1 ? 700 : 400, f = +(t.getAttribute("font-size") || t.parentNode.getAttribute("font-size")), y = +t.getAttribute("y"), x = L.x - beamEm(s, b) * f / 2;
  const box = (i, n) => [x + beamEm(s.slice(0, i), b) * f, y - f * 0.4, x + beamEm(s.slice(0, i + n), b) * f, y + f * 0.4];
  return t === L.t1 ? [box(0, s.length)] : [...s].flatMap((c, i) => /\d/.test(c) ? [Object.assign(box(i, 1), { num: true })] : []);      // 房間名稱一塊；面積一個數字一塊（num）
}));
const beamPath = p => `M${p.map(q => q.join(" ")).join("L")}Z`;
function beamSides() {                                 // 現在畫哪一邊：沒自己切過就照系統（排水先看腳下…）；那一邊沒有梁就換另一邊
  const b = plan.beam, d = BEAM[plan.site]?.side?.[sys] || {}, first = d[plan.floor] || d["*"] || "over";
  const w = beamWant || { over: first === "over", under: first === "under" };
  const r = { over: w.over && !!b.over.length, under: w.under && !!b.under.length };
  if ((w.over || w.under) && !r.over && !r.under) r[b.over.length ? "over" : "under"] = true;
  return r;
}
function beamDraw() {                                  // 換樓層、換系統、按開關都重畫
  const can = kind === "plan" && !!plan?.beam, on = can && beamOn > 0, turned = $("beamBar").hidden === on;
  $("beamBtn").hidden = !can;
  $("beamBtn").setAttribute("aria-pressed", on);
  $("beamBar").hidden = !on;
  view.classList.toggle("beamon", on);
  beamLabel();
  beamTx = []; beamInk = null; beamKey = "";
  if (!can || !beamG) return;
  beamG.textContent = beamT.textContent = beamC.textContent = "";
  const b = plan.beam, s = on ? beamSides() : {}, both = s.over && s.under, codes = new Set();
  const up = plans[site.items[site.items.indexOf(curIdx) + 1]]?.floor;       // 上一層的樓層代號
  const pipe = on ? mepTexts.map(pipeBox) : [];
  const text = (cls, a, p, len, room, at, spots, ...ways) => {      // at(t)：字在梁上的位置（0～1）；spots：可以放的位置，前面的優先；room：字最寬多少；p：梁、柱的外框
    const box = [0, 1].map(j => Math.min(...p.map(v => v[j])) - 40).concat([0, 1].map(j => Math.max(...p.map(v => v[j])) + 40));
    beamTx.push({ e: el("text", { class: cls }, cls === "col" || cls === "stop" ? beamC : beamT), a, len, room, at, spots, ways, box, near: beamNear(pipe, box) });      // near：附近的管線字
  };
  if (on) for (const [cls, L] of [["stop", s.under && b.stop || []], ["col", b.cols]]) for (const q of L) {      // stop：只到這層樓板的柱，在腳下
    codes.add(q.c);
    el("path", { d: beamPath(q.p), class: `bc ${cls}` }, beamG);
    const [x0, x1, y0, y1] = [0, 1].flatMap(j => [Math.min(...q.p.map(v => v[j])), Math.max(...q.p.map(v => v[j]))]), wide = x1 - x0 > y1 - y0;
    text(cls, 0, q.p, Math.max(x1 - x0, y1 - y0), x1 - x0, t => wide ? [x0 + (x1 - x0) * t, (y0 + y1) / 2] : [(x0 + x1) / 2, y0 + (y1 - y0) * t], [0.5, 0.3, 0.7, 0.15, 0.85], q.c);
    beamTx.at(-1).tall = !wide;
  }
  if (on) for (const side of ["under", "over"]) {
    const chip = $(side === "over" ? "beamOver" : "beamUnder"), L = b[side];
    chip.setAttribute("aria-pressed", !!s[side]);
    chip.disabled = !L.length;
    chip.querySelector("small").textContent = !L.length ? "這層沒有" : L[0].c[0] === "F" ? "地梁" :
      `${[...new Set(L.map(q => q.lv || (side === "over" ? up : plan.floor)))].join("、")} 樓板`;
    if (s[side]) for (const q of L) {
      codes.add(q.c);
      el("path", { d: beamPath(q.p), class: `bm ${side}` }, beamG);
      const [p, r, v, w] = q.p, len = Math.hypot(r[0] - p[0], r[1] - p[1]);
      let a = Math.atan2(r[1] - p[1], r[0] - p[0]) * 180 / Math.PI;
      if (a > 89) a -= 180; else if (a <= -91) a += 180;                                       // 字不要倒過來，直的由下往上讀
      text(side, a, q.p, len, both ? len * 0.44 : len,                                         // 兩邊一起看：頭上、腳下各用半根梁
        t => [0, 1].map(j => (p[j] + w[j] + (r[j] + v[j] - p[j] - w[j]) * t) / 2),
        !both ? [0.5, 0.38, 0.62, 0.25, 0.75, 0.31, 0.69, 0.15, 0.85, 0.08, 0.92] : [0.27, 0.2, 0.38, 0.12, 0.73, 0.8, 0.62, 0.88, 0.5, 0.06, 0.94].map(t => side === "over" ? t : 1 - t),
        `${q.c} ${q.s.join("×")}${q.tag ? ` ${q.tag}` : ""}`, q.c);
    }
  }
  const col = T => T.e.classList.contains("col") || T.e.classList.contains("stop");
  beamTx.sort((m, n) => col(n) - col(m) || m.len - n.len);                                     // 柱號先放，再來短的梁：長的梁比較有地方讓
  beamG.append(...beamG.querySelectorAll(".bc"));      // 柱畫在梁上面
  if (on && beamOn === 2) for (const q of [...b.over, ...b.under, ...b.cols]) codes.add(q.c);   // 沒字：關掉的那一邊，底圖的編號也不要跑出來
  view.querySelectorAll(".note").forEach(e => e.style.visibility = codes.has(e.textContent.split(" ").at(-1)) ? "hidden" : "");   // 底圖本來就有的梁號、柱號先讓開
  if (turned && PV.auto) PV.fit(); else PV.apply();     // 開關出現、消失：圖跟著讓位
}
function beamLabel() {                                 // 「梁柱」下面的小字：現在是有字還是沒字
  $("beamBtn").querySelector("small").textContent = $("beamBar").hidden ? "" : beamText() ? "有字" : "沒字";
}
PV.corner = () => {                                    // 左下角「頭上／腳下」開關佔的寬、高
  if ($("beamBar").hidden) return null;
  const s = svg.getBoundingClientRect(), b = $("beamBar").getBoundingClientRect();
  return [b.right - s.left, s.bottom - b.top];
};
function beamFit(k) {                                  // 梁號、柱號的大小和位置跟著縮放：不壓到管線的字、別的梁號，盡量躲開圖示和房間面積。整串放不下就只寫編號（尺寸少一筆會看錯），再不行就藏；最大 20px
  const on = beamText(), put = [], key = [k, PV.auto, noWire, mode].join();      // put：已經放好的字
  if (!beamTx.length || key === beamKey) return;       // 只是拖著圖走：不用重放
  beamKey = key;
  if (on && beamInk?.wire !== noWire) beamInk = inkMap();
  const room = on ? roomText() : [], thin = Math.min(1, 0.35 / k);               // thin：放大後線條相對變細，比較不擋字
  for (const T of beamTx) {
    const near = on ? T.near.filter(n => n.h * TXT * k >= 4 && !(n.wire && noWire)) : [], by = on ? beamNear(put, T.box) : [], area = beamNear(room, T.box), num = area.filter(b => b.num), name = area.filter(b => !b.num);
    const was = T.t; T.t = "";
    if (on) for (const [t, z] of [...k < 0.15 ? [] : T.ways.slice(0, -1).map(t => [t, 1]), [T.ways.at(-1), 1], [T.ways.at(-1), 0.8]]) {      // z：編號放不下，再試小一號的字
      const last = t === T.ways.at(-1), n = beamEm(t, 700), f = Math.min(T.room * k * 0.92 / n, z * Math.min(20, Math.max(12, 26 * k)));
      if (f < (z < 1 ? 9 : last ? 7 : 9.5)) continue;
      const w = (n * f + 2) / k, h = (f * 0.75 + 2) / k, lim = Math.min(0.5, (T.tall ? h * 1.1 : w) / 2 / T.len), max = last ? 0.25 : 0.08;      // lim：字不要超出梁的兩頭；max：一個字最多被蓋幾成
      const code = beamEm(T.ways.at(-1), 700) / n;     // 編號佔整串的幾成：編號被蓋到比尺寸被蓋到嚴重（FWG 會看成 WG）
      const go = q => {
        const [x, y] = T.at(q), S = beamBox(x, y, T.a, w, h), n = beamHit(S, near) + 2 * beamHit(S, by), ar = num.length ? beamHit(num, S) : 0;
        const I = S.map(b => beamInk.of(b) * thin), ink = Math.max(...I), ic = Math.max(...I.slice(0, Math.ceil(S.length * code)));
        return { q, x, y, S, n, bad: ink > 0.4 || ic > 0.33 || ar > 0.3, c: 4 * n + Math.max(0, ink - 0.2) + 2 * Math.max(0, ic - 0.2) + ar / 2 + beamHit(S, name) / 3 };
      };
      let m = !PV.auto && was === t && T.q >= lim && T.q <= 1 - lim ? go(T.q) : null;            // 自己縮放時字不要跳來跳去：還讀得到就留在原位
      if (!m || m.n > max || m.bad) for (const q of T.spots) { const c = go(Math.min(1 - lim, Math.max(lim, q))); if (!m || c.c < m.c - 0.05) m = c; if (m.c <= 0.03) break; }
      if (m.n > max || !last && m.bad) continue;                                                 // 有字被圖示蓋掉一大半、或會蓋到面積的數字：只寫編號比較好找空位
      T.t = t; T.q = m.q; put.push(...m.S);
      if (T.e.textContent !== t) T.e.textContent = t;
      T.e.setAttribute("transform", `translate(${m.x} ${m.y}) rotate(${T.a})`);
      T.e.setAttribute("font-size", f / k); T.e.setAttribute("stroke-width", f * 0.24 / k);
      break;
    }
    T.e.style.display = T.t ? "" : "none";
  }
}
$("beamBtn").onclick = () => {
  beamOn = !beamOn ? 1 : beamText() ? 2 : 0;
  store.set("beam", String(beamOn));
  beamDraw();
};
for (const side of ["over", "under"]) $(side === "over" ? "beamOver" : "beamUnder").onclick = () => {
  const s = beamSides();
  beamWant = { ...s, [side]: !s[side] };
  beamDraw();
};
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
view.classList.toggle("nowire", noWire);
setMode(mode);
const lastSite = sites.find(s => s.name === store.get("site", ""));   // 上次在看的工地直接打開
if (lastSite) openSite(lastSite);
}
