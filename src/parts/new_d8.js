
/* ---------- Program-level reporting: curriculum maps built from each course's crosswalk ---------- */
function programCourses(v){ return K("course").filter(c => !v || (c.program || "") === v).sort((a, b) => String(a.code || a.name).localeCompare(String(b.code || b.name), undefined, { numeric: true })); }
function programBlocks(v){
  const cs = programCourses(v); if (!cs.length) return [];
  const short = (c) => c.code || clip(c.name, 14); const blocks = [];
  blocks.push({ h: "Courses in the program" }, { table: { head: ["Course", "Title", "Term", "Objectives", "Outcomes or competencies", "Weeks", "Graded items", "Crosswalk links"], rows: cs.map(c => [c.code || "", c.name, c.term || "", (c.objectives || "").split("\n").filter(Boolean).length, (c.competencies || "").split("\n").filter(Boolean).length, (c.weeks || []).length, S.assignments.filter(a => norm(a.course) === norm(c.name)).length, (c.xwalk || []).length]) } });
  const sources = [...new Set(cs.flatMap(c => (c.xwalk || []).map(x => x.source)))].sort();
  for (const src of sources){
    const key = (it) => { const m = String(it).match(/^Domain (\d+):\s*([^|]*)/); return m ? `Domain ${m[1]}: ${m[2].trim()}` : String(it); };
    const items = [...new Set(cs.flatMap(c => (c.xwalk || []).filter(x => x.source === src).map(x => key(x.item))))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    blocks.push({ h: "Curriculum map: " + src }, { table: { head: ["Area", ...cs.map(short), "Courses"], rows: items.map(it => { const counts = cs.map(c => (c.xwalk || []).filter(x => x.source === src && key(x.item) === it).length); return [it, ...counts.map(n => n || ""), counts.filter(Boolean).length]; }) } });
    const subs = new Map();
    for (const c of cs) for (const x of (c.xwalk || [])){ if (x.source !== src || !/\|\s*\d+\.\d+/.test(x.item)) continue; const k = x.item.split("|")[1].trim(); const s = subs.get(k) || new Set(); s.add(short(c)); subs.set(k, s); }
    if (subs.size) blocks.push({ h: "Sub-competencies addressed: " + src }, { table: { head: ["Sub-competency", "Courses", "Count"], rows: [...subs.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([k, s]) => [k, [...s].join(", "), s.size]) } });
  }
  const am = new Map();
  for (const c of cs) for (const a of S.assignments.filter(a => norm(a.course) === norm(c.name))){ const m = byId("amap-" + a.id); for (const x of (m?.maps || [])){ const k = x.source + "|" + x.item; const e = am.get(k) || { source: x.source, item: x.item, n: 0, cs: new Set() }; e.n++; e.cs.add(short(c)); am.set(k, e); } }
  if (am.size) blocks.push({ h: "Assessment map: what graded work measures" }, { table: { head: ["Source", "Item", "Graded items", "Courses"], rows: [...am.values()].sort((a, b) => a.source.localeCompare(b.source) || a.item.localeCompare(b.item, undefined, { numeric: true })).map(e => [e.source, e.item, e.n, [...e.cs].join(", ")]) } });
  return blocks;
}
const NARR = {
  summary: "Write a short outcomes summary that a nursing professor will submit to the department. The reader is a department chair or assessment committee.",
  email: "Write a short cover email the professor will send with this report to the department chair or curriculum committee: what the report covers, the two or three findings that matter, and what the professor is asking for or plans to do. Start with a line 'Subject: ...'. Ignore the four-part structure below.",
  talking: "Write talking points the professor can use to present this report in a curriculum or faculty meeting: five to seven short points, each one line starting with '- ', ending with the decision or discussion wanted. Ignore the four-part structure below.",
  selfstudy: "Write a paragraph suitable for an accreditation self-study narrative describing how this course or program maps to and assesses its objectives, competencies, and standards, citing only the data below. Formal, third person ('the program', 'the course'). Ignore the four-part structure below and the first-person rule.",
  students: "Write a short note to students explaining, in plain words, how the course's work connects to the competencies and standards they are being prepared for, without numbers. Ignore the four-part structure below."
};

/* ---------- Re-read a syllabus with Claude and fill everything ---------- */
$("#coSmart").addEventListener("click", () => runGen({ goBtn: $("#coSmart"), statusSel: "#coSylStatus", work: async (signal) => {
  const syl = $("#coSyl").value.trim(); if (!syl) fail("Upload or paste the syllabus first.");
  const out = await S.sample.json(`Extract structured data from this university course syllabus. Copy from the syllabus only. Use an empty string or empty list when something is not stated. Never guess.
Return one JSON object with:
"name": course title; "code": course number; "term": term or semester; "level": "bachelor", "master", "doctoral" or "";
"objectives": course objectives, each as plain text WITHOUT any mapping tag in parentheses;
"outcomes": student learning outcomes, program goals, or clinical competencies listed separately from the objectives, same rule;
"weeks": the schedule, up to 30 rows of {"n": week or module number, "topic": topics and dates, "readings": readings and materials, "due": what is due};
"texts": every required or recommended text as {"citation": full citation as written, "required": true or false};
"graded": every graded component as {"name": "", "weight": "", "description": one or two sentences from the syllabus};
"tags": if objectives, outcomes, or graded items carry mapping tags (for example AACN Essentials domains or sub-competencies, concepts, NONPF areas, CCNE elements), one row per tag as {"obj": the objective, outcome, or graded item text, "framework": the framework name as written, "item": the single domain, sub-competency, concept, or area}.
Reply with only the JSON object.

SYLLABUS:
${clip(syl, 52000)}`, { signal, cache: false, modelTier: "complex" });
  if (!out || typeof out !== "object") fail("Claude could not read that syllabus. Try again, or fill the fields by hand.");
  const list = (x) => (Array.isArray(x) ? x : []).map(cell).filter(Boolean);
  if (cell(out.name) && !$("#coName").value.trim()) $("#coName").value = cell(out.name);
  if (cell(out.code) && !$("#coCode").value.trim()) $("#coCode").value = cell(out.code);
  if (cell(out.term)) $("#coTerm").value = cell(out.term);
  if (LEVELS[out.level] && !$("#coLevel").value) $("#coLevel").value = out.level;
  const obj = list(out.objectives), oc = list(out.outcomes);
  if (obj.length) $("#coObj").value = obj.join("\n"); if (oc.length) $("#coComp").value = oc.join("\n");
  const weeks = (Array.isArray(out.weeks) ? out.weeks : []).map(w => ({ n: cell(w?.n), topic: cell(w?.topic), readings: cell(w?.readings), due: cell(w?.due) })).filter(w => w.topic || w.readings || w.due);
  if (weeks.length){ CO.weeks = weeks; coRenderWeeks(); }
  const tags = (Array.isArray(out.tags) ? out.tags : []).map(t => ({ obj: clip(cell(t?.obj), 300), source: clip(cell(t?.framework), 160), item: clip(cell(t?.item), 300) })).filter(t => t.obj && t.source && t.item).slice(0, 150);
  if (tags.length) CO.xwalk = tags;
  CO.texts = (Array.isArray(out.texts) ? out.texts : []).map(t => ({ citation: cell(t?.citation), required: !!t?.required })).filter(t => t.citation.length > 8);
  CO.graded = (Array.isArray(out.graded) ? out.graded : []).map(g => ({ name: cell(g?.name), weight: cell(g?.weight), description: cell(g?.description) })).filter(g => g.name);
  coSmartOut();
  return `Read: ${obj.length} objectives, ${oc.length} outcomes, ${weeks.length} weeks, ${tags.length} mapping tags, ${CO.texts.length} texts, ${CO.graded.length} graded items. Check the fields, then save the course.`;
} }));
function coSmartOut(){
  const box = $("#coSmartOut"); box.replaceChildren(); const t = CO.texts || [], g = CO.graded || [];
  if (!t.length && !g.length) return;
  const st = h("span", { class: "status" });
  const addTexts = h("button", { class: "btn", type: "button", onclick: async () => {
    if (!(await coSave())) return; let n = 0;
    for (const x of t){ if (K("lib").some(l => norm(l.detail).includes(norm(x.citation).slice(0, 40)) || norm(l.title) === norm(x.citation).slice(0, norm(l.title).length))) continue;
      await store.put({ kind: "lib", id: rid("l"), type: "textbook", title: clip(x.citation, 300), detail: clip(x.citation + " | " + (x.required ? "Required" : "Recommended") + " in " + ($("#coCode").value || $("#coName").value), 500), text: "", scope: "course", courseId: CO.id, always: false, version: "", cat: "other", retired: false, updatedAt: Date.now() }); n++; }
    st.textContent = `Added ${n} to the Library (${t.length - n} were already there).`; st.className = "status ok";
  } }, `Add ${t.length} texts to the Library`);
  const addGraded = h("button", { class: "btn", type: "button", onclick: async () => {
    if (!(await coSave())) return; let n = 0; const cname = $("#coName").value.trim(), code = $("#coCode").value.trim();
    for (const x of g){ const title = clip((code ? code + ": " : "") + x.name, 300); if (S.assignments.some(a => a.title === title)) continue;
      const id = rid("a"); await store.put({ kind: "assignment", id, title, course: cname, directions: `${x.name}\nWeight in the course grade: ${x.weight || "not stated"}.\n\n${x.description || "Paste the full directions here before using this for feedback."}`, rubric: "", notes: "", latePerDay: null, level: "", subject: "", updatedAt: Date.now() });
      const maps = (CO.xwalk || []).filter(k => norm(k.obj).startsWith(norm(x.name).slice(0, 20))).map(k => ({ source: k.source, item: k.item })); if (maps.length) await store.put({ kind: "amap", id: "amap-" + id, title, maps, updatedAt: Date.now() }); n++; }
    st.textContent = `Added ${n} graded items as assignments (${g.length - n} were already there).`; st.className = "status ok";
  } }, `Add ${g.length} graded items as assignments`);
  box.append(h("div", { class: "sec" }, h("span", { class: "label" }, "Also found in the syllabus"), h("div", { class: "row" }, t.length ? addTexts : null, g.length ? addGraded : null), st));
}
$("#coAddDoc").addEventListener("click", async () => {
  if (!CO.id && !(await coSave())) return;
  TABS.lb("items"); lbLoad(null); $("#lbType").value = "other"; fillSelect($("#lbScope"), lbScopeOpts(), "course:" + CO.id); $("#lbTitle").focus();
  setStatus("#lbStatus", "Add any document for this course: a rubric packet, clinical handbook, evaluation form, or policy. It is saved with the course and can be replaced at any time.");
});
$("#lbTidy").addEventListener("click", () => runGen({ goBtn: $("#lbTidy"), statusSel: "#lbStatus", work: async (signal) => {
  const raw = $("#lbText").value.trim(); if (raw.length < 40) fail("Paste or upload the document first.");
  const r = await S.sample(`Clean up this ${$("#lbType").selectedOptions[0].textContent.toLowerCase()} so each standard, key element, domain, competency, objective, or chapter sits on its own line with its number or code first. Keep the original wording exactly. Remove page headers, footers, page numbers, and repeated titles. Do not add, merge, summarize, or invent anything. Keep the hierarchy by indenting sub-items with two spaces. Reply with only the cleaned text.

DOCUMENT:
${clip(raw, 55000)}`, { signal, cache: false, onText: ({ text }) => { $("#lbText").value = text; } });
  $("#lbText").value = (r.text || "").trim() || raw; lbCount();
  return "Cleaned up. Compare it against the original before you save.";
} }));
