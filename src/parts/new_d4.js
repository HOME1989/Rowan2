
/* ---------- Announcements ---------- */
const AN = { out: makeComposer($("#anOut"), { type: "announcement", label: "Announcement" }) };
function renderAN(){
  if ($("#v-announcements").hidden) return;
  const c = curCourse(); const weeks = c?.weeks || [];
  $("#anCourse").textContent = c ? courseLabel(c) : "";
  const note = $("#anNotice");
  if (!c){ note.hidden = false; note.textContent = "Choose the working course at the top of the page. To add one, go to Library, Courses and syllabi."; }
  else if (!weeks.length){ note.hidden = false; note.textContent = "This course has no weekly outline yet. In Library, upload the syllabus and click Read the weekly outline. You can still write general messages here."; }
  else note.hidden = true;
  fillSelect($("#anType"), kindOptions("announce"));
  fillSelect($("#anWeek"), [["", "No specific week"], ...weeks.map((w, i) => [String(i), `Week ${w.n}${w.topic ? ": " + clip(w.topic, 60) : ""}`])]);
  $("#anAll").disabled = !weeks.length;
  $("#anLibWrap").hidden = !$("#anRes").checked;
  renderChecklist($("#anLib"), libItems(READING_TYPES));
  renderOutputs($("#anSaved"), $("#anSavedCount"), $("#anSavedDl"), ["announcement"], AN.out);
}
LISTS.push(renderAN);
$("#anRes").addEventListener("change", renderAN);
const AN_LEN = { short: "about 120 words", medium: "about 220 words", long: "about 400 words" };
function anPrompt(c, wi, kind){
  const w = wi != null ? c.weeks[wi] : null; const next = wi != null ? c.weeks[wi + 1] : null; const lk = levelKey(c);
  const refs = $("#anRes").checked ? checkedItems($("#anLib")) : [];
  const due = S.assignments.filter(a => inCourse({ course: a.course }, c)).slice(0, 12).map(a => a.title);
  return `You are drafting an announcement a university nursing professor will post to the whole class in the course site.

WHAT THIS ANNOUNCEMENT SHOULD DO
${kindInstr("announce", kind)}
${$("#anNotes").value.trim() ? "\nPROFESSOR'S NOTES FOR THIS MESSAGE (follow them):\n" + clip($("#anNotes").value.trim(), 2000) + "\n" : ""}
COURSE
${c ? courseLabel(c) : "(no course chosen)"}${c?.program ? " | Program: " + c.program : ""}
${levelLine(lk)}${c?.notes ? "\nCourse notes: " + clip(c.notes, 800) : ""}${c?.objectives ? "\nCourse objectives:\n" + clip(c.objectives, 1800) : ""}${kind === "boards" ? "\nSTANDARDS AND EXAM BLUEPRINTS ON FILE:\n" + libBlock(mapSources(c).filter(x => !String(x.id).startsWith("co-")).slice(0, 4), "S", 8000) : ""}
${w ? `\nTHIS WEEK (from the syllabus)\nWeek ${w.n}: ${w.topic || "(topic not listed)"}\nReadings and materials: ${w.readings || "(none listed)"}\nDue: ${w.due || "(nothing listed)"}${next ? `\nComing next: Week ${next.n}: ${next.topic || ""}` : ""}` : "\nNo specific week was chosen. Keep the message general to the course."}
${due.length ? "\nAssignments saved for this course: " + due.join("; ") : ""}
${refs.length ? "\nSAVED REFERENCES YOU MAY POINT TO (only these; name a chapter only if it appears in the contents):\n" + libBlock(refs, "R", 12000) : ""}
${$("#anTips").checked ? "\nSTUDY STRATEGIES THE PROFESSOR TEACHES (work in one or two that fit this week's material):\n" + strategiesText() : ""}
${$("#anAI").checked ? "\nUSING AI TO STUDY (include two or three sentences in the professor's words, based on this):\n" + aiText(lk) : ""}

Start with a subject line in the form "Subject: ..." and then a blank line.
Length of the body: ${lenText("#anWords", "#anLen", AN_LEN)}.
Use only the readings, dates, and due items given above. If something is not listed, do not mention it.

${ANO.text(lk)}
${msgRules({ to: "the class", noNames: true, quote: $("#anQuote").checked, lists: true })}
Reply with only the announcement text.`;
}
$("#anGo").addEventListener("click", () => runGen({ goBtn: $("#anGo"), stopBtn: $("#anStop"), statusSel: "#anStatus", doneMsg: "Written. Edit it, then copy or save.", work: async (signal) => {
  const c = curCourse(); const wv = $("#anWeek").value; const wi = c && wv !== "" ? Number(wv) : null; const kind = $("#anType").value;
  if (kind === "custom" && !$("#anNotes").value.trim()) fail("For a custom message, say what you want in the notes box.");
  const ttl = `${wi != null ? "Week " + c.weeks[wi].n + ": " : ""}${$("#anType").selectedOptions[0].textContent}`;
  AN.out.show("", ttl, {});
  const r = await S.sample(anPrompt(c, wi, kind), { signal, cache: false, onText: ({ text }) => AN.out.stream(text) });
  AN.out.show((r.text || "").trim(), ttl, {});
} }));
$("#anAll").addEventListener("click", () => runGen({ goBtn: $("#anAll"), stopBtn: $("#anStop"), statusSel: "#anStatus", work: async (signal) => {
  const c = curCourse(); if (!c || !(c.weeks || []).length) fail("This course needs a weekly outline first.");
  const kind = $("#anType").value === "custom" ? "week" : $("#anType").value; const label = ([...$("#anType").options].find(o => o.value === kind) || { textContent: "The week ahead" }).textContent;
  let n = 0;
  for (let i = 0; i < c.weeks.length; i++){
    setStatus("#anStatus", `Writing week ${i + 1} of ${c.weeks.length}…`);
    const r = await S.sample(anPrompt(c, i, kind), { signal, cache: false });
    const now = Date.now() + i;
    await store.put({ kind: "output", id: rid("o"), type: "announcement", title: `Week ${c.weeks[i].n}: ${label}`.slice(0, 200), text: (r.text || "").trim().slice(0, 40000), courseId: c.id, course: c.name, student: "", createdAt: now, updatedAt: now });
    n++;
  }
  return `${n} announcements drafted and saved below. Open each one to review it before you post.`;
} }));

/* ---------- Reports and outcomes ---------- */
const RP = { model: null, sheets: null };
function amapFor(title){ const a = S.assignments.find(x => x.title === title); return a ? byId("amap-" + a.id) : null; }
/* Charts for reports: one horizontal bar chart drawn on a canvas, reused on screen, in Word, and in PDF. */
function chartCanvas(c, scale){
  scale = scale || 2; const W = 720, pad = 14, rowH = 30, top = 34, labW = 250; const n = c.labels.length; const H = top + n * rowH + pad;
  const cv = document.createElement("canvas"); cv.width = W * scale; cv.height = H * scale; cv.style.cssText = "width:100%;max-width:" + W + "px;height:auto;border:1px solid var(--line);border-radius:8px;background:#fff";
  cv.setAttribute("role", "img"); cv.setAttribute("aria-label", c.title + ": " + c.labels.map((l, i) => l + " " + c.values[i] + (c.unit || "")).join(", "));
  const g = cv.getContext("2d"); g.scale(scale, scale); g.fillStyle = "#FFFFFF"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#17202C"; g.font = "600 14px Arial, Helvetica, sans-serif"; g.textBaseline = "middle"; g.fillText(c.title, pad, 17);
  const max = c.max || Math.max(...c.values, 1); const x0 = pad + labW, bw = W - x0 - 70;
  g.strokeStyle = "#E3E7EE"; g.lineWidth = 1; for (let k = 0; k <= 4; k++){ const x = x0 + bw * k / 4; g.beginPath(); g.moveTo(x, top - 4); g.lineTo(x, H - pad + 2); g.stroke(); }
  const fit = (t, w) => { t = String(t); if (g.measureText(t).width <= w) return t; while (t.length > 3 && g.measureText(t + "…").width > w) t = t.slice(0, -1); return t + "…"; };
  c.labels.forEach((lab, i) => {
    const v = Number(c.values[i]) || 0; const y = top + i * rowH; const w = Math.max(v > 0 ? 2 : 0, bw * Math.min(1, v / max));
    g.font = "12.5px Arial, Helvetica, sans-serif"; g.fillStyle = "#17202C"; g.fillText(fit(lab, labW - 12), pad, y + rowH / 2);
    g.fillStyle = c.grade ? (v >= 85 ? "#23704F" : v >= 75 ? "#B7791F" : "#AE3434") : (c.colors && c.colors[i]) || "#2E49AE"; g.fillRect(x0, y + 6, w, rowH - 12);
    g.fillStyle = "#17202C"; g.font = "600 12.5px Arial, Helvetica, sans-serif"; g.fillText((c.fmt ? c.fmt(v) : String(Math.round(v * 10) / 10)) + (c.unit || ""), x0 + w + 8, y + rowH / 2);
  });
  return cv;
}
const chartSheetRows = (c) => [[c.title], ["Item", "Value", "Bar"], ...c.labels.map((l, i) => { const v = Number(c.values[i]) || 0; return [l, Math.round(v * 10) / 10, "█".repeat(Math.round(30 * Math.min(1, v / (c.max || Math.max(...c.values, 1)))))]; }), []];
function buildReport(){
  const scope = $("#rpScope").value, pick = $("#rpPick").value;
  const recs = scopeRecs(scope, pick); const st = computeStats(recs); const label = scopeLabel(scope, pick);
  const ex = byId($("#rpExam").value); const withNames = $("#rpNames").checked; const withInteg = $("#rpInteg").checked;
  const blocks = []; const sheets = [];
  const narr = $("#rpNarrText").value.trim();
  if (narr){ blocks.push({ h: "Summary" }); blocks.push(...textBlocks(narr)); }
  const overview = [["Papers with feedback", st.n], ["Students", st.students || "–"], ["Papers scored", st.nScored], ["Average score", pctFmt(st.mean)], ["Median score", pctFmt(st.median)], ["Low to high", st.min == null ? "–" : `${Math.round(st.min)}% to ${Math.round(st.max)}%`], ["Submitted late", st.late], ["Feedback posted", st.posted], ["Scores still needing review", st.review]];
  blocks.push({ h: "Assignment results" }, { table: { head: ["Measure", "Value"], rows: overview } });
  sheets.push({ name: "Overview", aoa: [["Report", label], ["Exported", isoDate(Date.now())], [], ["Measure", "Value"], ...overview] });
  if (st.nScored){ const rows = st.buckets.map(([lab, n]) => [lab, n, pctFmt(n / st.nScored * 100)]); blocks.push({ h: "Score distribution" }, { chart: { title: "Papers in each score range", labels: st.buckets.map(b => b[0]), values: st.buckets.map(b => b[1]), colors: ["#23704F", "#2E49AE", "#B7791F", "#AE3434"] } }, { table: { head: ["Score range", "Papers", "Share"], rows } }); sheets.push({ name: "Distribution", aoa: [["Score range", "Papers", "Share"], ...rows] }); }
  if (st.byTitle.length > 1){ const rows = st.byTitle.map(x => [x.title, x.n, pctFmt(x.mean)]); blocks.push({ h: "By assignment" }, ...(st.byTitle.some(x => x.mean != null) ? [{ chart: { title: "Average score by assignment", labels: st.byTitle.filter(x => x.mean != null).map(x => x.title), values: st.byTitle.filter(x => x.mean != null).map(x => x.mean), max: 100, unit: "%", grade: true } }] : []), { table: { head: ["Assignment", "Papers", "Average score"], rows } }); sheets.push({ name: "By assignment", aoa: [["Assignment", "Papers", "Average score"], ...rows] }); }
  if (st.criteria.length){ const rows = st.criteria.map(x => [x.name, pctFmt(x.avg), x.n]); blocks.push({ h: "Rubric criteria, lowest first" }, { chart: { title: "Average score by rubric criterion", labels: st.criteria.slice(0, 14).map(x => x.name), values: st.criteria.slice(0, 14).map(x => x.avg), max: 100, unit: "%", grade: true } }, { table: { head: ["Criterion", "Average", "Papers"], rows } }); sheets.push({ name: "Rubric criteria", aoa: [["Criterion", "Average percent", "Papers"], ...st.criteria.map(x => [x.name, Math.round(x.avg * 10) / 10, x.n])] }); }
  if (st.reqs.length){ const rows = st.reqs.map(x => [x.name, x.met, x.partial, x.missing]); blocks.push({ h: "Required parts of the work" }, { table: { head: ["Required part", "Met", "Partly", "Missing"], rows } }); sheets.push({ name: "Required parts", aoa: [["Required part", "Met", "Partly", "Missing"], ...rows] }); }
  /* coverage: assignments + exam */
  const cov = new Map();
  const add = (source, item, kind, what, pct) => { const k = source + "|" + norm(item); const c = cov.get(k) || { source, item, a: new Set(), q: [], pcts: [] }; if (kind === "a") c.a.add(what); else { c.q.push(what); if (pct != null) c.pcts.push(pct); } cov.set(k, c); };
  for (const t of new Set(recs.map(r => r.assignmentTitle))){ const m = amapFor(t); if (m) for (const x of (m.maps || [])) add(x.source, x.item, "a", t); }
  if (ex) for (const q of (ex.questions || [])) for (const x of (q.maps || [])) add(x.source, x.item, "q", q.n, q.pct);
  const covRows = [...cov.values()].sort((a, b) => a.source.localeCompare(b.source) || String(a.item).localeCompare(String(b.item), undefined, { numeric: true })).map(c => [c.source, c.item, [...c.a].join("; "), c.q.length ? c.q.join(", ") : "", c.pcts.length ? pctFmt(mean(c.pcts)) : ""]);
  if (covRows.length){ const head = ["Source", "Objective or competency", "Assessed by assignments", "Exam questions", "Exam correct"]; blocks.push({ h: "Objective and Essentials coverage" }, { table: { head, rows: covRows } }); sheets.push({ name: "Coverage", aoa: [head, ...covRows] }); }
  if (scope === "program") blocks.push(...programBlocks(pick));
  const xc = scope === "course" ? byId(pick) : null;
  if (xc?.xwalk?.length){ const head = ["Course objective or competency", "Standard or blueprint", "Item"]; blocks.push({ h: "Objectives crosswalk" }, { table: { head, rows: xc.xwalk.map(x => [x.obj, x.source, x.item]) } }); }
  let exInfo = null;
  if (ex){
    const scores = (ex.students || []).map(s => { const a = s.r.split("").filter(x => x !== "-"); return a.length ? a.filter(x => x === "1").length / a.length * 100 : null; }).filter(x => x != null);
    const tm = new Map(); for (const q of ex.questions || []){ const k = norm(q.topic || "Not sorted"); const t = tm.get(k) || { topic: q.topic || "Not sorted", n: 0, pcts: [] }; t.n++; if (q.pct != null) t.pcts.push(q.pct); tm.set(k, t); }
    const trows = [...tm.values()].map(t => ({ ...t, pct: mean(t.pcts) })).sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101)).map(t => [t.topic, t.n, pctFmt(t.pct)]);
    exInfo = { title: ex.title, n: (ex.questions || []).length, students: scores.length, mean: mean(scores), trows };
    blocks.push({ h: "Exam: " + ex.title }, { table: { head: ["Measure", "Value"], rows: [["Questions", exInfo.n], ["Students", exInfo.students || "not loaded"], ["Class average", pctFmt(exInfo.mean)], ["Median", pctFmt(median(scores))]] } }, ...(trows.some(t => t[2] !== "–" && t[2] !== "") ? [{ chart: { title: "Class correct by exam topic", labels: [...tm.values()].map(t => ({ ...t, pct: mean(t.pcts) })).filter(t => t.pct != null).sort((a, b) => a.pct - b.pct).slice(0, 14).map(t => t.topic), values: [...tm.values()].map(t => mean(t.pcts)).filter(p => p != null).sort((a, b) => a - b).slice(0, 14), max: 100, unit: "%", grade: true } }] : []), { table: { head: ["Topic (weakest first)", "Questions", "Class correct"], rows: trows } });
    sheets.push({ name: "Exam topics", aoa: [["Exam", ex.title], [], ["Topic", "Questions", "Class correct"], ...trows] });
  }
  if (withInteg){ const rows = [["Papers screened", st.screened], ["Flagged for possible plagiarism (moderate or high)", st.flagPlag], ["Flagged for AI-generated writing (moderate or high)", st.flagAI]]; blocks.push({ h: "Integrity screen (estimates, not findings)" }, { table: { head: ["Measure", "Papers"], rows } }); sheets.push({ name: "Integrity", aoa: [["Measure", "Papers"], ...rows] }); }
  if (withNames && recs.length){
    const rows = recs.slice().sort((a, b) => String(a.student || "").localeCompare(String(b.student || "")) || String(a.assignmentTitle).localeCompare(String(b.assignmentTitle))).map(r => { const t = totals(r); return [r.student || "Unnamed", r.assignmentTitle || "", t.has && t.scoredAny ? `${fmt(t.final)} / ${fmt(t.max)}` : "", Number(r.daysLate) || 0, r.posted ? "Yes" : "No", r.strength || "", r.growth || ""]; });
    const head = ["Student", "Assignment", "Score", "Days late", "Posted", "Strength", "Next step"]; blocks.push({ h: "Students", pageBreak: true }, { table: { head, rows } }); sheets.push({ name: "Students", aoa: [head, ...rows] });
  }
  RP.heads = blocks.filter(b => b.h).map(b => b.h); { let keep = true; const fb = blocks.filter(b => { if (b.h) keep = !RPX.hidden.has(b.h.split(":")[0]); return keep; }); blocks.length = 0; blocks.push(...fb); }
  RP.model = { title: "Outcomes report: " + label, subtitle: [`${st.n} paper${st.n === 1 ? "" : "s"}`, ex ? "exam: " + ex.title : "", withNames ? "contains student names" : "no student names", "exported " + fmtDate(Date.now())].filter(Boolean).join(" · "), blocks };
  { const cs = blocks.filter(b => b.chart); RP.chartSheet = cs.length ? { name: "Charts", aoa: cs.flatMap(b => chartSheetRows(b.chart)) } : null; }
  RP.sheets = null; RP.label = label; RP.stats = st; RP.recs = recs; RP.exInfo = exInfo; RP.covRows = covRows;
  return RP;
}
function renderRP(){
  if ($("#v-reports").hidden) return;
  fillScope($("#rpScope"), $("#rpPick"), $("#rpPickLab"));
  const c = curCourse(); const exams = K("exam").filter(x => !c || !x.courseId || x.courseId === c.id).sort(byName);
  fillSelect($("#rpExam"), [["", exams.length ? "No exam" : "No exams saved yet"], ...exams.map(x => [x.id, x.title])]);
  renderChecklist($("#rpMapSrc"), mapSources($("#rpScope").value === "course" ? byId($("#rpPick").value) || c : c));
  const R = buildReport(); const v = $("#rpView");
  $("#rpTitle").textContent = "Outcomes: " + R.label; $("#rpMeta").textContent = R.stats.n ? `${R.stats.n} papers` : "";
  v.replaceChildren(); renderRPSections(R.heads);
  if (!R.stats.n && !R.exInfo && !R.heads.includes("Objectives crosswalk") && !R.heads.includes("Courses in the program")){ v.append(h("p", { class: "empty" }, "Nothing to report on yet for this choice. Reports are built from the feedback you save and the exams you analyze.")); return; }
  for (const b of R.model.blocks){
    if (b.h) v.append(h("h3", { class: "h" }, b.h));
    else if (b.p) v.append(h("p", { class: "isum" }, b.p));
    else if (b.chart) v.append(chartCanvas(b.chart));
    else if (b.table) v.append(h("div", { class: "tablewrap" }, table(b.table.head, b.table.rows.map(r => r.map(x => String(x ?? ""))), b.table.head.map((x, i) => i).filter(i => i > 0 && b.table.rows.every(r => /^[\d.,%–\s/to-]*$/.test(String(r[i] ?? "")))))));
  }
}
LISTS.push(renderRP);
["#rpScope", "#rpPick", "#rpExam", "#rpNames", "#rpInteg"].forEach(id => $(id).addEventListener("change", renderRP));
$("#rpNarrText").addEventListener("change", renderRP);
$("#rpNarr").addEventListener("click", () => runGen({ goBtn: $("#rpNarr"), statusSel: "#rpNarrStatus", doneMsg: "Summary written. Edit it; it is included in every download.", work: async (signal) => {
  const R = buildReport(); if (!R.stats.n && !R.exInfo && R.model.blocks.length < 3) fail("There is nothing to summarize yet for this choice.");
  const txt = (b) => b.h ? "\n" + b.h.toUpperCase() : b.p ? b.p : b.table ? b.table.rows.filter(r => !/^Student$/.test(b.table.head[0])).slice(0, 40).map(r => r.join(" | ")).join("\n") : "";
  const data = R.model.blocks.filter(b => !(b.h && /^(Summary|Students)$/.test(b.h))).map(txt).join("\n");
  const labels = R.recs.slice(0, 80).map(r => `strength: ${r.strength || "-"} | next step: ${r.growth || "-"}`).join("\n");
  const r = await S.sample(`${NARR[$("#rpNarrKind").value] || NARR.summary}
It is about: ${R.label}.

DATA
${clip(data, 22000)}

WHAT THE PROFESSOR NOTED ON INDIVIDUAL PAPERS (students not named)
${clip(labels, 9000) || "(none)"}

Write four short parts with these plain headings on their own lines: Results, What students did well, Common gaps, Planned changes.
- Results: two or three sentences with the key numbers from the data, exactly as given.
- What students did well and Common gaps: patterns only, each tied to the rubric criteria, required parts, exam topics, or objectives in the data.
- Planned changes: two or three concrete, modest teaching actions that follow from the gaps. Phrase them as the professor's plan ("I will").
About 180 to 260 words. Professional and plain. First person. No student names. No markdown, no bullet symbols, no em dashes. Use only the numbers given; do not invent any. If a part has no supporting data, say so in one sentence.
Reply with only the summary.`, { signal, cache: false, onText: ({ text }) => { $("#rpNarrText").value = text; } });
  $("#rpNarrText").value = (r.text || "").trim(); renderRP();
} }));
$("#rpMap").addEventListener("click", () => runGen({ goBtn: $("#rpMap"), statusSel: "#rpMapStatus", work: async (signal) => {
  const srcs = checkedItems($("#rpMapSrc")); if (!srcs.length) fail("Tick at least one source to map to. Add course objectives in Library if the list is empty.");
  const titles = [...new Set(scopeRecs($("#rpScope").value, $("#rpPick").value).map(r => r.assignmentTitle))];
  const todo = titles.map(t => S.assignments.find(a => a.title === t)).filter(Boolean);
  if (!todo.length) fail("None of the assignments in this choice are saved in your assignment library, so there are no directions to map.");
  let n = 0;
  for (const a of todo){
    setStatus("#rpMapStatus", `Mapping ${n + 1} of ${todo.length}: ${a.title}…`);
    const out = await S.sample.json(`Map this course assignment to the objectives, domains, or competencies it genuinely assesses, for a nursing professor's program reporting.

ASSIGNMENT: ${a.title}
DIRECTIONS:
${clip(a.directions, 6000)}
${a.rubric ? "\nRUBRIC:\n" + clip(a.rubric, 3000) : ""}

MAPPING SOURCES
${libBlock(srcs, "M", 30000)}

Choose only items the assignment directly requires students to demonstrate. At most 4 items per source. Copy each item exactly from the source text. Never invent an objective or competency.
Reply with only a JSON array: [{"s":"M1","item":""}]. Reply [] if nothing fits.`, { signal, cache: false });
    const maps = (Array.isArray(out) ? out : []).map(m => { const mm = String(m?.s || "").match(/^M(\d+)$/i); const s = mm ? srcs[Number(mm[1]) - 1] : null; return s && cell(m.item) ? { source: clip(s.title, 160), item: clip(cell(m.item), 300) } : null; }).filter(Boolean).slice(0, 24);
    await store.put({ kind: "amap", id: "amap-" + a.id, title: a.title, maps, updatedAt: Date.now() }); n++;
  }
  renderRP(); return `Mapped ${n} assignment${n === 1 ? "" : "s"}. See "Objective and Essentials coverage" in the report. Review it before you rely on it.`;
} }));
$$("[data-rpdl]").forEach(b => b.addEventListener("click", () => {
  const R = buildReport();
  if (!R.stats.n && !R.exInfo && R.model.blocks.length < 3){ setStatus("#rpDlStatus", "Nothing to download yet for this choice.", "err"); return; }
  downloadDoc(b.dataset.rpdl, R.model, R.sheets, "Outcomes report - " + R.label, $("#rpDlStatus"));
}));
