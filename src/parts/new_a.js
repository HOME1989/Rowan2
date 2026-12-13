
/* ---------- Toolbox helpers ---------- */
function h(tag, props, ...kids){
  const n = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)){
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (k !== "list" && k in n) n[k] = v;
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()){ if (c == null || c === false) continue; n.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return n;
}
const $$ = (s, root) => [...(root || document).querySelectorAll(s)];
function arm(btn, fn, confirmText){
  let t = null; const label = btn.textContent;
  btn.addEventListener("click", () => {
    if (!t){ btn.textContent = confirmText || "Confirm delete"; t = setTimeout(() => { btn.textContent = label; t = null; }, 4000); return; }
    clearTimeout(t); t = null; btn.textContent = label; fn();
  });
  return btn;
}
function fillSelect(sel, options, value){
  const prev = value !== undefined ? value : sel.value;
  sel.replaceChildren(...options.map(([v, label]) => { const o = document.createElement("option"); o.value = v; o.textContent = label; return o; }));
  sel.value = options.some(o => o[0] === prev) ? prev : (options[0] ? options[0][0] : "");
}
const norm = (s) => String(s == null ? "" : s).toLowerCase().replace(/\s+/g, " ").trim();
const clip = (s, n) => { s = String(s == null ? "" : s); return s.length > n ? s.slice(0, n) : s; };
const pctFmt = (v) => v == null || !Number.isFinite(v) ? "–" : Math.round(v) + "%";
const mean = (a) => a.length ? a.reduce((t, x) => t + x, 0) / a.length : null;
const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const LISTS = [];
let refreshQueued = false;
function refreshLists(){
  if (refreshQueued) return; refreshQueued = true;
  Promise.resolve().then(() => { refreshQueued = false; for (const f of LISTS){ try { f(); } catch (e){ console.error(e); } } });
}
function barCell(p){ const b = h("div", { class: "bar " + (p == null ? "" : p < 60 ? "low" : p < 75 ? "mid" : "ok") }); const i = h("i"); i.style.width = Math.max(0, Math.min(100, p || 0)) + "%"; b.append(i); return b; }
function table(head, rows, numCols){
  const nc = new Set(numCols || []);
  const t = h("table", { class: "data" });
  t.append(h("thead", null, h("tr", null, head.map((c, i) => h("th", { class: nc.has(i) ? "num" : "" }, c)))));
  t.append(h("tbody", null, rows.map(r => h("tr", null, r.map((c, i) => h("td", { class: nc.has(i) ? "num" : "" }, c == null ? "" : c))))));
  return t;
}
