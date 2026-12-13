
/* ---------- Downloads: Word, Excel, PDF, CSV from one model ---------- */
LIBS.jspdf = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
LIBS.autotable = "https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js";
const pdfSafe = (s) => String(s ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, "-").replace(/…/g, "...").replace(/[·•]/g, "-").replace(/[✓✔]/g, "x").replace(/[^\x09\x0A\x20-\x7E -ÿ]/g, "");
async function modelToWord(model){
  await loadScript(LIBS.docx); const D = window.docx;
  const run = (text, o = {}) => new D.TextRun({ text: String(text ?? ""), bold: o.bold, italics: o.italics, color: o.color, size: o.size });
  const P = (text, o = {}) => new D.Paragraph({ spacing: { after: o.after ?? 120 }, heading: o.heading, pageBreakBefore: o.pageBreak, children: [run(text, o)] });
  const kids = [P(model.title, { heading: D.HeadingLevel.TITLE })];
  if (model.subtitle) kids.push(P(model.subtitle, { color: "5B6576", after: 240 }));
  for (const b of model.blocks){
    if (b.h) kids.push(P(b.h, { heading: D.HeadingLevel.HEADING_1, pageBreak: !!b.pageBreak }));
    else if (b.p != null) kids.push(P(b.p, b.muted ? { color: "5B6576", size: 20 } : {}));
    else if (b.chart){ const cv = chartCanvas(b.chart, 2); const blob = await new Promise(r => cv.toBlob(r, "image/png")); const w = 600; kids.push(new D.Paragraph({ spacing: { after: 160 }, children: [new D.ImageRun({ type: "png", data: new Uint8Array(await blob.arrayBuffer()), transformation: { width: w, height: Math.round(w * cv.height / cv.width) }, altText: { title: b.chart.title, description: cv.getAttribute("aria-label"), name: b.chart.title } })] })); }
    else if (b.table){
      const cellOf = (c, bold) => new D.TableCell({ margins: { top: 60, bottom: 60, left: 90, right: 90 }, children: [new D.Paragraph({ children: [run(c, { bold, size: 18 })] })] });
      kids.push(new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, rows: [new D.TableRow({ tableHeader: true, children: b.table.head.map(c => cellOf(c, true)) }), ...b.table.rows.map(r => new D.TableRow({ children: b.table.head.map((_, i) => cellOf(r[i], false)) }))] }));
      kids.push(P("", { after: 160 }));
    }
  }
  const doc = new D.Document({ styles: { default: { document: { run: { font: "Calibri", size: 22 } } } }, sections: [{ properties: {}, children: kids }] });
  return D.Packer.toBlob(doc);
}
async function modelToPdf(model){
  await loadScript(LIBS.jspdf); await loadScript(LIBS.autotable);
  const doc = new window.jspdf.jsPDF({ unit: "pt", format: "letter" });
  const L = 54, W = doc.internal.pageSize.getWidth() - 2 * L, H = doc.internal.pageSize.getHeight() - 54; let y = 60;
  const line = (text, size, bold, gap, color) => {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(...(color || [23, 32, 44]));
    for (const ln of doc.splitTextToSize(pdfSafe(text), W)){ if (y > H){ doc.addPage(); y = 60; } doc.text(ln, L, y); y += size * 1.38; }
    y += gap || 0;
  };
  line(model.title, 18, true, 4); if (model.subtitle) line(model.subtitle, 9.5, false, 12, [91, 101, 118]);
  for (const b of model.blocks){
    if (b.h){ if (b.pageBreak){ doc.addPage(); y = 60; } y += 6; line(b.h, 13, true, 4); }
    else if (b.p != null) line(b.p, b.muted ? 9.5 : 11, false, 5, b.muted ? [91, 101, 118] : null);
    else if (b.chart){ const cv = chartCanvas(b.chart, 2); const ih = W * cv.height / cv.width; if (y + ih > H){ doc.addPage(); y = 60; } doc.addImage(cv.toDataURL("image/png"), "PNG", L, y, W, ih); y += ih + 14; }
    else if (b.table){
      doc.autoTable({ head: [b.table.head.map(pdfSafe)], body: b.table.rows.map(r => b.table.head.map((_, i) => pdfSafe(r[i]))), startY: y, margin: { left: L, right: L }, styles: { fontSize: 8.5, cellPadding: 4, overflow: "linebreak" }, headStyles: { fillColor: [46, 73, 174] } });
      y = doc.lastAutoTable.finalY + 18;
    }
  }
  return doc.output("blob");
}
async function sheetsToXlsx(sheets){
  await loadScript(LIBS.xlsx); const X = window.XLSX; const wb = X.utils.book_new(); const used = new Set();
  for (const s of sheets){
    let name = String(s.name || "Sheet").replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet"; let k = 2; while (used.has(name)) name = name.slice(0, 28) + " " + k++; used.add(name);
    const ws = X.utils.aoa_to_sheet(s.aoa);
    const widths = []; for (const r of s.aoa.slice(0, 200)) r.forEach((c, i) => { widths[i] = Math.min(70, Math.max(widths[i] || 8, String(c ?? "").length + 2)); });
    ws["!cols"] = widths.map(w => ({ wch: w })); X.utils.book_append_sheet(wb, ws, name);
  }
  return new Blob([X.write(wb, { bookType: "xlsx", type: "array" })]);
}
function sheetsToCsv(sheets){
  const esc = (c) => { const t = String(c ?? ""); return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  return "﻿" + sheets.map(s => (sheets.length > 1 ? esc(s.name) + "\r\n" : "") + s.aoa.map(r => r.map(esc).join(",")).join("\r\n")).join("\r\n\r\n");
}
function modelToSheets(model){ const out = []; let name = "Report"; for (const b of model.blocks){ if (b.h) name = b.h; else if (b.table) out.push({ name, aoa: [b.table.head, ...b.table.rows] }); } const cs = model.blocks.filter(b => b.chart); if (cs.length) out.push({ name: "Charts", aoa: cs.flatMap(b => chartSheetRows(b.chart)) }); return out.length ? out : [{ name: "Report", aoa: model.blocks.filter(b => b.p != null).map(b => [b.p]) }]; }
async function downloadDoc(kind, model, sheets, baseName, statusEl){
  const say = (msg, cls) => { if (statusEl){ statusEl.textContent = msg; statusEl.className = "status" + (cls ? " " + cls : ""); } };
  if (!S.dl){ say("Downloads aren't available in this view. Open the page in Claude to download.", "err"); return; }
  say("Building the file…");
  const base = safeName(baseName + " - " + isoDate(Date.now()));
  try {
    sheets = sheets || (model ? modelToSheets(model) : []);
    if (kind === "word") await S.dl.save({ filename: base + ".docx", data: await modelToWord(model) });
    else if (kind === "pdf") await S.dl.save({ filename: base + ".pdf", data: await modelToPdf(model) });
    else if (kind === "excel") await S.dl.save({ filename: base + ".xlsx", data: await sheetsToXlsx(sheets) });
    else await S.dl.save({ filename: base + ".csv", data: sheetsToCsv(sheets) });
    say("File saved.", "ok");
  } catch (e){
    const c = e?.code; if (!c) console.error(e);
    say(c === "declined" ? "Download cancelled." : c === "rate_limited" ? "A download is already waiting for you to confirm." : (!c && e?.message) ? e.message : "Couldn't build the file. Try again.", c === "declined" ? "" : "err");
  }
}

/* ---------- Setup: saved setups ---------- */
function renderSU(){
  if ($("#v-setup").hidden) return;
  const list = K("setup").sort(byName);
  $("#suList").replaceChildren(...list.map(s => {
    const v = s.voice || {}; const on = S.settings.setupId === s.id;
    const del = arm(h("button", { class: "btn link danger", type: "button" }, "Delete"), async () => { try { await store.remove(s.id); if (S.settings.setupId === s.id){ S.settings.setupId = ""; saveSettingsSoon(); } } catch { setStatus("#suStatus", "Couldn't delete.", "err"); } }, "Confirm");
    return h("li", { class: on ? "cur" : "" },
      h("div", { style: "min-width:0" }, h("div", { class: "who" }, s.name + (on ? " · in use" : "")), h("div", { class: "meta" }, [v.length, v.tone, v.challenge ? v.challenge + " challenge" : "", v.level && v.level !== "auto" ? LEVELS[v.level] : "", v.signature].filter(Boolean).join(" · "))),
      h("div", { class: "row" },
        h("button", { class: "btn", type: "button", onclick: () => { applySetup(s.id); setStatus("#suStatus", `"${s.name}" is now in use.`, "ok"); } }, "Use"),
        h("button", { class: "btn", type: "button", onclick: async () => { try { await store.put({ ...s, voice: voiceOf(S.settings), updatedAt: Date.now() }); S.settings.setupId = s.id; saveSettingsSoon(); setStatus("#suStatus", `"${s.name}" updated with your current settings.`, "ok"); } catch { setStatus("#suStatus", "Couldn't update.", "err"); } } }, "Update"),
        h("button", { class: "btn", type: "button", onclick: async () => { try { await store.put({ kind: "setup", id: rid("s"), name: (s.name + " (copy)").slice(0, 120), voice: clone(s.voice || {}), updatedAt: Date.now() }); } catch { setStatus("#suStatus", "Couldn't duplicate.", "err"); } } }, "Duplicate"),
        h("button", { class: "btn", type: "button", onclick: () => exportSetup({ only: s }) }, "Export"), del));
  }));
  if (!list.length) $("#suList").append(h("li", null, h("p", { class: "empty" }, "No saved setups yet. Set your voice on the feedback page, then name it and save it here.")));
}
LISTS.push(renderSU);
$("#suSave").addEventListener("click", async () => {
  const name = $("#suName").value.trim(); if (!name){ setStatus("#suStatus", "Give this setup a name.", "err"); $("#suName").focus(); return; }
  const id = rid("s");
  try { await store.put({ kind: "setup", id, name: name.slice(0, 120), voice: voiceOf(S.settings), updatedAt: Date.now() }); S.settings.setupId = id; saveSettingsSoon(); $("#suName").value = ""; setStatus("#suStatus", `Saved "${name}".`, "ok"); }
  catch { setStatus("#suStatus", "Couldn't save. Try again.", "err"); }
});

/* ---------- Setup: quotes ---------- */
let QU = null;
function quRender(){
  if (!QU) QU = clone(quoteList());
  $("#quList").replaceChildren(...QU.map((q, i) => {
    const t = h("input", { type: "text", value: q.t || "", placeholder: "The quote, exactly", "aria-label": "Quote " + (i + 1) }); t.addEventListener("input", () => { q.t = t.value; });
    const a = h("input", { type: "text", value: q.a || "", placeholder: "Who said it, and where", "aria-label": "Attribution " + (i + 1) }); a.addEventListener("input", () => { q.a = a.value; });
    return h("div", { class: "quoteRow" }, t, a, h("button", { class: "btn link danger", type: "button", onclick: () => { QU.splice(i, 1); quRender(); } }, "Remove"));
  }));
  if (!QU.length) $("#quList").append(h("p", { class: "empty" }, "No quotes on the list. Add one, or leave it empty to never add a quote."));
}
$("#quAdd").addEventListener("click", () => { if (!QU) QU = clone(quoteList()); QU.push({ t: "", a: "" }); quRender(); });
$("#quSave").addEventListener("click", async () => {
  const items = (QU || []).map(q => ({ t: String(q.t || "").trim().slice(0, 400), a: String(q.a || "").trim().slice(0, 200) })).filter(q => q.t).slice(0, 60);
  try { await store.put({ kind: "quotes", id: "quotes", items, updatedAt: Date.now() }); QU = clone(items); quRender(); setStatus("#quStatus", "Quotes saved.", "ok"); }
  catch { setStatus("#quStatus", "Couldn't save. Try again.", "err"); }
});

/* ---------- Setup: export, import, backup, restore ---------- */
const ID_OK = /^[A-Za-z0-9_.~:@+-]{1,120}$/;
const SHARE_KINDS = ["assignment", "grouping", "amap", "course", "lib", "exam", "setup", "quotes", "mtype", "mpreset"];
const ALL_KINDS = SHARE_KINDS.concat(["feedback", "roster", "output", "settings", "mem"]);
function cleanDoc(d, kinds){
  if (!d || typeof d !== "object" || !kinds.includes(d.kind) || typeof d.id !== "string" || !ID_OK.test(d.id)) return null;
  try { if (JSON.stringify(d).length > 400000) return null; } catch { return null; }
  if (d.kind === "settings") return { ...cleanSettings(d), kind: "settings", id: "settings" };
  return d;
}
async function saveJson(name, obj, statusSel){
  if (!S.dl){ setStatus(statusSel, "Downloads aren't available in this view.", "err"); return; }
  try { await S.dl.save({ filename: safeName(name) + ".json", data: JSON.stringify(obj, null, 2) }); setStatus(statusSel, "File saved.", "ok"); }
  catch (e){ setStatus(statusSel, e?.code === "declined" ? "Cancelled." : "Couldn't save the file.", e?.code === "declined" ? "" : "err"); }
}
function exportSetup(o){
  let docs = []; let voice = null; let name = "Faculty toolbox setup";
  if (o?.only){ voice = clone(o.only.voice || {}); name = "Setup - " + o.only.name; }
  else {
    if ($("#shVoice").checked){ voice = { ...voiceOf(S.settings), strategies: S.settings.strategies, aiStudy: S.settings.aiStudy }; docs.push(...K("setup"), ...K("quotes"), ...K("mtype"), ...K("mpreset")); }
    if ($("#shAssign").checked) docs.push(...K("assignment"), ...K("grouping"), ...K("amap"));
    if ($("#shCourses").checked) docs.push(...K("course"));
    if ($("#shLib").checked) docs.push(...K("lib"));
    if ($("#shExams").checked) docs.push(...K("exam").map(x => ({ ...x, students: [] })));
    if (!voice && !docs.length){ setStatus("#shStatus", "Tick at least one thing to export.", "err"); return; }
  }
  saveJson(name + " " + isoDate(Date.now()), { app: "faculty-toolbox", type: "setup", version: 1, exportedAt: new Date().toISOString(), name: o?.only?.name || "", voice, docs: clone(docs) }, o?.only ? "#suStatus" : "#shStatus");
}
$("#shExport").addEventListener("click", () => exportSetup(null));
async function importLegacy(d, statusSel){
  const list = (Array.isArray(d?.assignments) ? d.assignments : []).filter(x => x && typeof x.title === "string" && typeof x.directions === "string");
  let n = 0;
  for (const x of list){
    const id = typeof x.id === "string" && ID_OK.test(x.id) && x.id !== "settings" ? x.id : ("a-" + Date.now().toString(36) + n);
    await store.put({ kind: "assignment", id, title: x.title.slice(0, 300), course: String(x.course || "").slice(0, 300), directions: x.directions.slice(0, 60000), rubric: String(x.rubric || "").slice(0, 30000), notes: String(x.notes || "").slice(0, 4000), latePerDay: num(x.latePerDay), level: String(x.level || ""), subject: String(x.subject || ""), updatedAt: Number(x.updatedAt) || Date.now() });
    n++;
  }
  if (d?.settings && typeof d.settings === "object"){ const old = cleanSettings(d.settings); const keep = {}; for (const k of ["signature", "length", "tone", "steps", "greeting", "focus", "question", "practice", "checkPlag", "checkAI", "voiceSample", "avoid"]) if (k in d.settings) keep[k] = old[k]; S.settings = cleanSettings({ ...S.settings, ...keep, v: 3 }); applySettings(); await store.saveSettings(S.settings).catch(() => {}); }
  setStatus(statusSel, `Brought in ${n} assignment${n === 1 ? "" : "s"}${d?.settings ? " and the voice settings" : ""} from the Student Feedback Desk.`, "ok");
}
async function importFile(f, mode, statusSel){
  let d; try { d = JSON.parse(await f.text()); } catch { setStatus(statusSel, "That file can't be read. Choose a file exported from this app or the Student Feedback Desk.", "err"); return; }
  try {
    if (d?.app === "student-feedback-desk"){ await importLegacy(d, statusSel); return; }
    if (d?.app !== "faculty-toolbox" || !Array.isArray(d.docs)){ setStatus(statusSel, "That isn't a Faculty - toolbox file.", "err"); return; }
    const full = mode === "restore" && d.type === "backup";
    const docs = d.docs.map(x => cleanDoc(x, full ? ALL_KINDS : SHARE_KINDS)).filter(Boolean);
    let n = 0; setStatus(statusSel, "Bringing items in…");
    for (const x of docs){ if (x.kind === "settings") continue; await store.put(x.kind === "exam" && !full ? { ...x, students: [] } : x); n++; }
    const st = docs.find(x => x.kind === "settings");
    if (full && st){ S.settings = cleanSettings(st); applySettings(); await store.saveSettings(S.settings).catch(() => {}); }
    if (!full && d.voice && typeof d.voice === "object"){
      const nm = "Imported: " + (d.name || isoDate(Date.now()));
      await store.put({ kind: "setup", id: rid("s"), name: nm.slice(0, 120), voice: voiceOf(cleanSettings({ ...d.voice, v: 3 })), updatedAt: Date.now() }); n++;
    }
    QU = null; quRender(); refreshLists();
    setStatus(statusSel, full ? `Restored ${n} items and your settings.` : `Imported ${n} item${n === 1 ? "" : "s"}. ${d.voice ? "The voice was added under Saved setups; click Use to switch to it. " : ""}Items you already had with the same identity were updated.`, "ok");
  } catch (e){ setStatus(statusSel, e?.code === "quota_exceeded" ? "Storage filled up part way through. Delete old items and try again." : "Something went wrong part way through. Try again.", "err"); }
}
$("#shImportBtn").addEventListener("click", () => $("#shImport").click());
$("#shImport").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) importFile(f, "import", "#shStatus"); });
$("#backupBtn").addEventListener("click", () => saveJson("Faculty toolbox full backup " + isoDate(Date.now()), { app: "faculty-toolbox", type: "backup", version: 1, exportedAt: new Date().toISOString(), docs: clone(S.docs.filter(d => ALL_KINDS.includes(d.kind))) }, "#backupStatus"));
$("#restoreBtn").addEventListener("click", () => $("#restoreFile").click());
$("#restoreFile").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) importFile(f, "restore", "#backupStatus"); });

/* ---------- Setup: bring in Feedback Desk history from its Excel download ---------- */
$("#hiBtn").addEventListener("click", () => $("#hiFile").click());
$("#hiFile").addEventListener("change", async (e) => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  setStatus("#hiStatus", "Reading " + f.name + "…");
  try {
    await loadScript(LIBS.xlsx); const X = window.XLSX; const wb = X.read(new Uint8Array(await f.arrayBuffer()), { type: "array" });
    const main = wb.Sheets["Feedback"] ? X.utils.sheet_to_json(wb.Sheets["Feedback"], { defval: "" }) : [];
    if (!main.length || !("Feedback" in main[0]) || !("Assignment" in main[0])){ setStatus("#hiStatus", "That doesn't look like a Feedback Desk Excel download. It should have a sheet named Feedback.", "err"); return; }
    const detail = wb.Sheets["Rubric detail"] ? X.utils.sheet_to_json(wb.Sheets["Rubric detail"], { defval: "" }) : [];
    /* split the detail sheet into runs, one per paper, in the order they were written */
    const runs = []; let cur = null;
    for (const r of detail){
      const key = norm(r["Student"]) + "|" + norm(r["Assignment"]); const crit = String(r["Criterion"] || "");
      if (!cur || cur.key !== key || cur.rows.some(x => x.criterion === crit)){ cur = { key, rows: [], used: false }; runs.push(cur); }
      cur.rows.push({ criterion: crit, max: num(r["Out of"]), score: num(r["Score"]), suggested: num(r["Score"]), note: String(r["Note"] || "") });
    }
    const seen = new Set(S.feedback.map(r => norm(r.student) + "|" + norm(r.assignmentTitle) + "|" + norm(r.feedback).slice(0, 200)));
    const lvl = (p) => p >= 70 ? "high" : p >= 30 ? "moderate" : "low";
    let n = 0, skipped = 0, k = 0;
    for (const row of main){
      const student = String(row["Student"] || "").trim(), title = String(row["Assignment"] || "").trim(), fb = String(row["Feedback"] || "");
      const key = norm(student) + "|" + norm(title);
      const run = runs.find(x => !x.used && x.key === key); if (run) run.used = true;
      if (seen.has(key + "|" + norm(fb).slice(0, 200))){ skipped++; continue; }
      const days = Number(row["Days late"]) || 0; const ded = Number(row["Late deduction"]) || 0;
      let rs = run ? run.rows : [];
      if (!rs.length && row["Out of"] !== "" && row["Score"] !== "") rs = [{ criterion: "Total (imported)", max: num(row["Out of"]), score: num(row["Score"]), suggested: num(row["Score"]), note: "" }];
      const pp = num(row["Plagiarism estimate %"]), ap = num(row["AI estimate %"]); const notes = String(row["Integrity notes"] || "");
      const dm = String(row["Date"] || "").match(/^(\d{4})-(\d{2})-(\d{2})/); const t = dm ? new Date(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), 12).getTime() : Date.parse(row["Date"]); const created = (Number.isFinite(t) ? t : Date.now()) + (k++);
      await store.put({ kind: "feedback", id: rid("f"), createdAt: created, updatedAt: Date.now(), student, assignmentId: "", assignmentTitle: title || "Untitled", course: String(row["Course"] || ""), fileName: "", daysLate: days, latePerDay: days ? ded / days : 0, posted: /^y/i.test(String(row["Posted"] || "")),
        level: String(row["Level"] || ""), level_confidence: "", subject: String(row["Subject"] || ""), basis: "", requirements: [], rubric_scores: rs, strength: String(row["Strength"] || ""), growth: String(row["Next step"] || ""), feedback: fb, instructor_note: String(row["Private note"] || ""),
        integrity: { plagiarism: pp == null ? null : { percent: pp, level: lvl(pp), signals: [], summary: notes }, ai: ap == null ? null : { percent: ap, level: lvl(ap), signals: [], summary: pp == null ? notes : "" } }, imported: true });
      n++;
    }
    setStatus("#hiStatus", `Brought in ${n} piece${n === 1 ? "" : "s"} of feedback.${skipped ? " Skipped " + skipped + " already here." : ""} The directions check for each paper is not in the Excel file, so it is not carried over.`, "ok");
  } catch (err){ console.error(err); setStatus("#hiStatus", err?.code === "quota_exceeded" ? "Storage filled up part way through." : "Couldn't read that file.", "err"); }
});

/* ---------- Setup: end of term clean-up ---------- */
arm($("#clBtn"), async () => {
  setStatus("#clStatus", "Removing student data…");
  try {
    let n = 0;
    for (const d of S.docs.slice()){
      if (d.kind === "feedback" || d.kind === "roster" || (d.kind === "output" && (d.student || d.type === "reply")) || (d.kind === "mem" && d.student)){ await store.remove(d.id); n++; }
      else if (d.kind === "exam" && (d.students || []).length){ await store.patch(d.id, "exam", { students: [] }); n++; }
    }
    if (S.result && !S.result.example){ S.result = null; renderEmptyResult(); }
    if (E.id) exLoad(byId(E.id));
    setStatus("#clStatus", n ? `Done. ${n} item${n === 1 ? "" : "s"} with student data removed or cleared.` : "There was no student data to remove.", "ok");
  } catch { setStatus("#clStatus", "Stopped part way through. Try again.", "err"); }
}, "Confirm: remove student data");
