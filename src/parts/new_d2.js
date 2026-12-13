
/* ---------- Spreadsheet reading shared by rosters and exams ---------- */
async function readSheets(file){
  await loadScript(LIBS.xlsx); const X = window.XLSX;
  const isCsv = /\.csv$/i.test(file.name);
  const wb = isCsv ? X.read(await file.text(), { type: "string", raw: true }) : X.read(new Uint8Array(await file.arrayBuffer()), { type: "array" });
  return wb.SheetNames.map(name => ({ name, rows: X.utils.sheet_to_json(wb.Sheets[name], { header: 1, blankrows: false, defval: "" }) }));
}
const cell = (v) => String(v == null ? "" : v).replace(/\s+/g, " ").trim();
function toTable(rows){
  const hi = rows.findIndex(r => r.filter(c => cell(c)).length >= 2);
  if (hi < 0) return null;
  const width = Math.max(...rows.slice(hi).map(r => r.length));
  const headers = Array.from({ length: width }, (_, i) => cell(rows[hi][i]) || "Column " + (i + 1));
  const data = rows.slice(hi + 1).filter(r => r.some(c => cell(c))).map(r => Array.from({ length: width }, (_, i) => cell(r[i])));
  return data.length ? { headers, rows: data } : null;
}
function guessCols(headers, patterns){
  const used = new Set(); const out = {};
  for (const [key, re] of Object.entries(patterns)){ const i = headers.findIndex((hd, j) => !used.has(j) && re.test(hd)); if (i >= 0){ out[key] = i; used.add(i); } }
  return out;
}
function mapUI(box, tbl, roles, guesses, onApply, applyLabel, extra){
  const opts = [["", "(none)"], ...tbl.headers.map((hd, i) => [String(i), hd])];
  const sels = {};
  const grid = h("div", { class: "mapgrid" }, roles.map(([key, label]) => {
    const s = h("select", { id: "map-" + box.id + "-" + key }); fillSelect(s, opts, guesses[key] != null ? String(guesses[key]) : ""); sels[key] = s;
    return h("div", { class: "field" }, h("label", { htmlFor: s.id }, label), s);
  }));
  const show = Math.min(8, tbl.headers.length);
  const prev = table(tbl.headers.slice(0, show).map(x => clip(x, 28)), tbl.rows.slice(0, 3).map(r => r.slice(0, show).map(x => clip(x, 40))));
  const btn = h("button", { class: "btn primary", type: "button", onclick: () => { const m = {}; for (const k in sels) m[k] = sels[k].value === "" ? null : Number(sels[k].value); onApply(m); } }, applyLabel);
  box.replaceChildren(h("div", { class: "sec" }, h("span", { class: "label" }, `Match the columns · ${tbl.rows.length} rows found`), grid, extra || null, h("div", { class: "tablewrap" }, prev), h("div", { class: "row" }, btn)));
}
async function fileToPlainText(f){
  if (/\.(csv|xlsx|xls)$/i.test(f.name)){ const sheets = await readSheets(f); return sheets.map(s => s.rows.map(r => r.map(cell).filter(Boolean).join(" | ")).filter(Boolean).join("\n")).join("\n\n"); }
  return (await extractFile(f, false)).text;
}
function wireDrop(dropSel, btnSel, inputSel, onFile){
  const d = $(dropSel), inp = $(inputSel);
  $(btnSel).addEventListener("click", (e) => { e.stopPropagation(); inp.click(); });
  inp.addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) onFile(f); });
  ["dragenter", "dragover"].forEach(t => d.addEventListener(t, (e) => { e.preventDefault(); d.classList.add("over"); }));
  ["dragleave", "drop"].forEach(t => d.addEventListener(t, (e) => { e.preventDefault(); d.classList.remove("over"); }));
  d.addEventListener("drop", (e) => { const f = e.dataTransfer.files[0]; if (f) onFile(f); });
}

/* ---------- Library: courses ---------- */
const CO = { id: null, weeks: [] };
function coRenderWeeks(){
  const tb = $("#coWeeks"); tb.replaceChildren();
  CO.weeks.forEach((w, i) => {
    const inp = (k, label, width) => { const x = h("input", { type: "text", value: w[k] || "", "aria-label": label + ", row " + (i + 1) }); if (width) x.style.width = width; x.addEventListener("input", () => { w[k] = x.value; }); return x; };
    tb.append(h("tr", null, h("td", null, inp("n", "Week", "64px")), h("td", null, inp("topic", "Topic")), h("td", null, inp("readings", "Readings")), h("td", null, inp("due", "Due")),
      h("td", null, h("button", { class: "btn link danger", type: "button", onclick: () => { CO.weeks.splice(i, 1); coRenderWeeks(); } }, "Remove"))));
  });
  if (!CO.weeks.length) tb.append(h("tr", null, h("td", { colSpan: 5, class: "small" }, "No weeks yet. Upload the syllabus and click Read the weekly outline, or add weeks by hand.")));
}
function coLoad(c){
  CO.id = c?.id || null; CO.weeks = clone(c?.weeks || []); CO.xwalk = clone(c?.xwalk || []); CO.texts = []; CO.graded = []; $("#coSmartOut").replaceChildren();
  $("#coName").value = c?.name || ""; $("#coCode").value = c?.code || ""; $("#coTerm").value = c?.term || ""; $("#coProgram").value = c?.program || "";
  $("#coLevel").value = c?.level || ""; $("#coSyl").value = c?.syllabus || ""; $("#coObj").value = c?.objectives || ""; $("#coComp").value = c?.competencies || ""; $("#coNotes").value = c?.notes || "";
  $("#coDel").hidden = !c; coSylCount(); coRenderWeeks(); setStatus("#coSylStatus", "");
}
function coSylCount(){ const n = words($("#coSyl").value); $("#coSylCount").textContent = n ? n + " words" : ""; }
$("#coSyl").addEventListener("input", coSylCount);
function renderCO(){
  if ($("#v-library").hidden) return;
  const cs = K("course").sort(byName);
  fillSelect($("#coSel"), [["", cs.length ? "Choose a course…" : "No courses saved yet"], ...cs.map(c => [c.id, courseLabel(c)])], CO.id || "");
}
LISTS.push(renderCO);
$("#coSel").addEventListener("change", (e) => { const c = byId(e.target.value); coLoad(c || null); setStatus("#coStatus", ""); });
$("#coNew").addEventListener("click", () => { coLoad(null); renderCO(); $("#coName").focus(); setStatus("#coStatus", ""); });
$("#coDup").addEventListener("click", () => { if (!$("#coName").value.trim()){ setStatus("#coStatus", "Choose a course to duplicate first.", "err"); return; } CO.id = null; $("#coName").value += " (copy)"; $("#coDel").hidden = true; renderCO(); setStatus("#coStatus", "Copy ready. Change the term or name, then save."); });
$("#coAddWeek").addEventListener("click", () => { CO.weeks.push({ n: String(CO.weeks.length + 1), topic: "", readings: "", due: "" }); coRenderWeeks(); });
async function coSave(){
  const name = $("#coName").value.trim();
  if (!name){ setStatus("#coStatus", "Add the course name.", "err"); $("#coName").focus(); return false; }
  const id = CO.id || rid("c");
  const doc = { kind: "course", id, name: name.slice(0, 200), code: $("#coCode").value.trim().slice(0, 60), term: $("#coTerm").value.trim().slice(0, 60), program: $("#coProgram").value.trim().slice(0, 120), level: $("#coLevel").value,
    syllabus: $("#coSyl").value.slice(0, 60000), objectives: $("#coObj").value.trim().slice(0, 12000), competencies: $("#coComp").value.trim().slice(0, 12000), xwalk: (CO.xwalk || []).slice(0, 150), notes: $("#coNotes").value.trim().slice(0, 3000),
    weeks: CO.weeks.filter(w => (w.topic || w.readings || w.due || "").trim()).slice(0, 40).map(w => ({ n: String(w.n || "").slice(0, 12), topic: String(w.topic || "").slice(0, 300), readings: String(w.readings || "").slice(0, 600), due: String(w.due || "").slice(0, 300) })), updatedAt: Date.now() };
  try {
    await store.put(doc); CO.id = id; $("#coDel").hidden = false;
    if (!curCourse()){ S.settings.courseId = id; saveSettingsSoon(); }
    setStatus("#coStatus", "Course saved.", "ok"); refreshLists(); return true;
  } catch (e){ setStatus("#coStatus", e?.code === "quota_exceeded" ? "Storage is full." : "Couldn't save. Try again.", "err"); return false; }
}
$("#coSave").addEventListener("click", coSave);
arm($("#coDel"), async () => {
  const id = CO.id; if (!id) return;
  try { await store.remove(id); if (byId("roster-" + id)) await store.remove("roster-" + id); if (S.settings.courseId === id){ S.settings.courseId = ""; saveSettingsSoon(); } coLoad(null); setStatus("#coStatus", "Course and its roster deleted. Feedback already written stays in your history.", "ok"); }
  catch { setStatus("#coStatus", "Couldn't delete. Try again.", "err"); }
});
$("#coSylBtn").addEventListener("click", () => $("#coSylFile").click());
$("#coSylFile").addEventListener("change", async (e) => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  setStatus("#coSylStatus", "Reading " + f.name + "…");
  try { const r = await extractFile(f, false); $("#coSyl").value = r.text; coSylCount(); if (!$("#coName").value.trim()) $("#coName").value = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "); setStatus("#coSylStatus", "Syllabus loaded. Now read the weekly outline and the objectives.", "ok"); }
  catch (err){ setStatus("#coSylStatus", err.message, "err"); }
});
$("#coObjBtn").addEventListener("click", () => $("#coObjFile").click());
$("#coObjFile").addEventListener("change", async (e) => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try { $("#coObj").value = (await extractFile(f, false)).text.trim(); setStatus("#coStatus", "Objectives loaded from " + f.name + ". Review, then save.", "ok"); } catch (err){ setStatus("#coStatus", err.message, "err"); }
});
$("#coReadWeeks").addEventListener("click", () => runGen({ goBtn: $("#coReadWeeks"), statusSel: "#coSylStatus", work: async (signal) => {
  const syl = $("#coSyl").value.trim(); if (!syl) fail("Upload or paste the syllabus first.");
  const out = await S.sample.json(`From this course syllabus, extract the weekly (or module-by-module) schedule as data.
For each week or module give: "n" (the week or module number or label, short), "topic" (the topic or title), "readings" (assigned readings, chapters, videos, or materials, exactly as written), "due" (anything due that week, with dates if given).
Copy from the syllabus only. Leave a field as an empty string when the syllabus does not state it. Do not add or guess anything. At most 30 rows, in order.
Reply with only a JSON array: [{"n":"","topic":"","readings":"","due":""}]. If the syllabus has no schedule, reply [].

SYLLABUS:
${clip(syl, 50000)}`, { signal, cache: false });
  const rows = (Array.isArray(out) ? out : []).map(w => ({ n: cell(w?.n), topic: cell(w?.topic), readings: cell(w?.readings), due: cell(w?.due) })).filter(w => w.topic || w.readings || w.due);
  if (!rows.length) fail("No weekly schedule was found in the syllabus. Add the weeks by hand.");
  CO.weeks = rows; coRenderWeeks();
  return `Found ${rows.length} weeks. Check them against the syllabus, then save the course.`;
} }));
$("#coReadObj").addEventListener("click", () => runGen({ goBtn: $("#coReadObj"), statusSel: "#coSylStatus", work: async (signal) => {
  const syl = $("#coSyl").value.trim(); if (!syl) fail("Upload or paste the syllabus first.");
  const r = await S.sample(`Copy the course objectives (also called learning outcomes or course outcomes) from this syllabus exactly as written, one per line, with no numbering or commentary. If the syllabus also lists program outcomes or AACN Essentials competencies for the course, add them after a line that says "Related competencies:". If there are no objectives, reply with the single word NONE.

SYLLABUS:
${clip(syl, 50000)}`, { signal, cache: false });
  const t = (r.text || "").trim(); if (!t || /^NONE\b/i.test(t)) fail("No course objectives were found in the syllabus.");
  $("#coObj").value = t; return "Objectives copied from the syllabus. Check them, then save the course.";
} }));

/* ---------- Library: textbooks, references, objectives, standards ---------- */
const LB = { id: null };
const LIB_TYPES = { textbook: "Textbook", reference: "Reference", objectives: "Objectives", framework: "Standards", other: "Other" };
function lbScopeOpts(){ return [["program", "Every course (program-wide)"], ...K("course").sort(byName).map(c => ["course:" + c.id, "Only " + courseLabel(c)])]; }
function lbLoad(x){
  LB.id = x?.id || null; $("#lbHead").textContent = x ? "Edit material" : "Add material"; $("#lbDel").hidden = !x;
  $("#lbType").value = x?.type || "textbook"; $("#lbTitle").value = x?.title || ""; $("#lbDetail").value = x?.detail || ""; $("#lbText").value = x?.text || ""; $("#lbAlways").checked = !!x?.always; $("#lbVersion").value = x?.version || ""; $("#lbCat").value = x?.cat || "other"; $("#lbRetired").checked = !!x?.retired; $("#lbNewEd").hidden = !x;
  fillSelect($("#lbScope"), lbScopeOpts(), x && x.scope === "course" ? "course:" + x.courseId : "program"); lbCount();
}
function lbCount(){ const n = words($("#lbText").value); $("#lbTextCount").textContent = n ? n + " words" : ""; }
$("#lbText").addEventListener("input", lbCount);
function renderLB(){
  if ($("#v-library").hidden) return;
  const f = $("#lbFilter").value; const all = K("lib"); const list = all.filter(x => !f || x.type === f).sort(byName);
  $("#lbList").replaceChildren(...list.map(x => { const c = x.scope === "course" ? byId(x.courseId) : null;
    return h("li", { class: x.id === LB.id ? "cur" : "" }, h("div", { style: "min-width:0" }, h("div", { class: "who" }, x.title + (x.version ? " · " + x.version : "")), h("div", { class: "meta" }, [x.retired ? "RETIRED" : "", x.type === "framework" ? (FW_CATS[x.cat] || "Standard") : (LIB_TYPES[x.type] || "Other"), c ? courseLabel(c) : (x.scope === "course" ? "one course" : "every course"), x.always ? "always used" : "", x.text ? words(x.text) + " words of contents" : (x.type === "framework" || x.type === "objectives" ? "EMPTY: add contents to map to it" : "title only")].filter(Boolean).join(" · "))),
      h("div", { class: "row" }, h("button", { class: "btn", type: "button", onclick: () => { lbLoad(x); renderLB(); setStatus("#lbStatus", ""); } }, "Edit"))); }));
  if (!list.length) $("#lbList").append(h("li", null, h("p", { class: "empty" }, all.length ? "Nothing of that type yet." : "No materials saved yet. Add your first textbook on the right.")));
  $("#lbCount").textContent = all.length ? all.length + " saved" : "";
  const cur = $("#lbScope").value; fillSelect($("#lbScope"), lbScopeOpts(), cur || "program");
}
LISTS.push(renderLB);
$("#lbFilter").addEventListener("change", renderLB);
$("#lbNew").addEventListener("click", () => { lbLoad(null); renderLB(); $("#lbTitle").focus(); setStatus("#lbStatus", ""); });
$("#lbFileBtn").addEventListener("click", () => $("#lbFile").click());
$("#lbFile").addEventListener("change", async (e) => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  setStatus("#lbStatus", "Reading " + f.name + "…");
  try { const t = (await fileToPlainText(f)).trim(); $("#lbText").value = clip(t, 60000); lbCount(); if (!$("#lbTitle").value.trim()) $("#lbTitle").value = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "); setStatus("#lbStatus", t.length > 60000 ? "Loaded the first part of the file (it is long). Trim to the table of contents if you can." : "Loaded. Review, then save.", "ok"); }
  catch (err){ setStatus("#lbStatus", err.message || "Couldn't read that file.", "err"); }
});
$("#lbSave").addEventListener("click", async () => {
  const title = $("#lbTitle").value.trim(); if (!title){ setStatus("#lbStatus", "Add a title.", "err"); $("#lbTitle").focus(); return; }
  const sc = $("#lbScope").value; const id = LB.id || rid("l");
  const doc = { kind: "lib", id, type: $("#lbType").value, title: title.slice(0, 300), detail: $("#lbDetail").value.trim().slice(0, 500), text: $("#lbText").value.trim().slice(0, 60000), scope: sc.startsWith("course:") ? "course" : "program", courseId: sc.startsWith("course:") ? sc.slice(7) : "", always: $("#lbAlways").checked, version: $("#lbVersion").value.trim().slice(0, 120), cat: $("#lbCat").value, retired: $("#lbRetired").checked, updatedAt: Date.now() };
  try { await store.put(doc); LB.id = id; $("#lbDel").hidden = false; $("#lbHead").textContent = "Edit material"; setStatus("#lbStatus", "Saved.", "ok"); }
  catch (e){ setStatus("#lbStatus", e?.code === "quota_exceeded" ? "Storage is full." : "Couldn't save. Try again.", "err"); }
});
$("#lbNewEd").addEventListener("click", async () => {
  if (!LB.id) return;
  try { await store.patch(LB.id, "lib", { retired: true, always: false }); LB.id = null; $("#lbDel").hidden = true; $("#lbNewEd").hidden = true; $("#lbRetired").checked = false; $("#lbVersion").value = ""; $("#lbHead").textContent = "New edition"; $("#lbVersion").focus();
    setStatus("#lbStatus", "The old edition is kept as retired. Enter the new edition label, replace the contents, and save."); }
  catch { setStatus("#lbStatus", "Couldn't start a new edition.", "err"); }
});
arm($("#lbDel"), async () => { if (!LB.id) return; try { await store.remove(LB.id); lbLoad(null); setStatus("#lbStatus", "Deleted.", "ok"); } catch { setStatus("#lbStatus", "Couldn't delete.", "err"); } });

/* ---------- Library: rosters ---------- */
function splitName(full){
  const t = cell(full); if (!t) return { first: "", last: "" };
  if (t.includes(",")){ const [l, f] = t.split(","); return { first: cell(f).split(" ")[0] || "", last: cell(l) }; }
  const p = t.split(" "); return { first: p[0], last: p.length > 1 ? p[p.length - 1] : "" };
}
function renderRO(){
  if ($("#v-library").hidden) return;
  const c = curCourse(); $("#roNotice").hidden = !!c; $("#roDrop").hidden = !c;
  const r = curRoster(); $("#roDel").hidden = !r;
  $("#roMeta").textContent = c ? courseLabel(c) + (r ? ` · ${r.students.length} students` : " · no roster yet") : "";
  const box = $("#roTable"); box.replaceChildren();
  if (r && r.students.length){
    const extra = r.cols || [];
    box.append(table(["First name", "Last name", "Goes by", "Team", ...extra], r.students.map(s => [s.first, s.last, s.pref || "", s.group || "", ...extra.map(k => (s.extra || {})[k] || "")])));
  }
}
LISTS.push(renderRO);
wireDrop("#roDrop", "#roBtn", "#roFile", async (f) => {
  const c = curCourse(); if (!c){ setStatus("#roStatus", "Choose the working course at the top of the page first.", "err"); return; }
  setStatus("#roStatus", "Reading " + f.name + "…");
  try {
    const tbl = toTable((await readSheets(f))[0]?.rows || []);
    if (!tbl){ setStatus("#roStatus", "No rows were found in that file.", "err"); return; }
    const g = guessCols(tbl.headers, { first: /^(first|given)(\s*name)?$|first\s*name/i, last: /^(last|family|sur)(\s*name)?$|last\s*name|surname/i, pref: /prefer|nick|goes by/i, group: /team|group|section|cohort/i, full: /^(student(\s*name)?|name|full\s*name)$/i });
    const keepBox = h("div", { class: "field" }, h("span", { class: "label" }, "Other columns to keep (optional)"),
      h("div", { class: "checklist" }, tbl.headers.map((hd, i) => h("label", { class: "ck" }, h("input", { type: "checkbox", value: String(i) }), hd))),
      h("span", { class: "hint" }, "Keep a column only if it should shape feedback, such as program track. Leave ID numbers and emails unticked."));
    mapUI($("#roMap"), tbl, [["first", "First name"], ["last", "Last name"], ["full", "Full name (if one column)"], ["pref", "Preferred name"], ["group", "Team or group"]], g, async (m) => {
      if (m.first == null && m.full == null){ setStatus("#roStatus", "Choose the first name column, or the full name column.", "err"); return; }
      const used = new Set(Object.values(m).filter(v => v != null));
      const keep = $$("input:checked", keepBox).map(i => Number(i.value)).filter(i => !used.has(i)).slice(0, 6);
      const students = tbl.rows.map(r => {
        const sp = m.full != null ? splitName(r[m.full]) : { first: "", last: "" };
        const s = { first: (m.first != null ? r[m.first] : sp.first).slice(0, 60), last: (m.last != null ? r[m.last] : sp.last).slice(0, 60), pref: m.pref != null ? r[m.pref].slice(0, 60) : "", group: m.group != null ? r[m.group].slice(0, 60) : "", extra: {} };
        for (const i of keep) if (r[i]) s.extra[tbl.headers[i].slice(0, 40)] = r[i].slice(0, 120);
        return s;
      }).filter(s => s.first || s.last).slice(0, 400);
      if (!students.length){ setStatus("#roStatus", "No student names were found with those columns.", "err"); return; }
      try { await store.put({ kind: "roster", id: "roster-" + c.id, courseId: c.id, students, cols: keep.map(i => tbl.headers[i].slice(0, 40)), updatedAt: Date.now() }); $("#roMap").replaceChildren(); setStatus("#roStatus", `Roster saved: ${students.length} students for ${courseLabel(c)}.`, "ok"); }
      catch (e){ setStatus("#roStatus", e?.code === "quota_exceeded" ? "Storage is full." : "Couldn't save the roster. Try again.", "err"); }
    }, "Save roster", keepBox);
    setStatus("#roStatus", "Check the column matches below, then save.");
  } catch (err){ setStatus("#roStatus", err.message || "Couldn't read that file.", "err"); }
});
arm($("#roDel"), async () => { const r = curRoster(); if (!r) return; try { await store.remove(r.id); setStatus("#roStatus", "Roster deleted.", "ok"); } catch { setStatus("#roStatus", "Couldn't delete.", "err"); } });
