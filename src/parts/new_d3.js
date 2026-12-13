
/* ---------- Exam analysis ---------- */
const newExam = () => ({ id: null, title: "", courseId: curCourse()?.id || "", course: curCourse()?.name || "", level: "", questions: [], students: [], analyzedAt: null });
let E = newExam();
const EX = { out: makeComposer($("#exOut"), { type: "study", label: "Study outline", placeholder: "The study outline appears here. Edit it freely before you copy or save it." }), qTbl: null, rTbl: null };
const pctVal = (v) => { const t = String(v == null ? "" : v).replace("%", "").trim(); if (t === "" || isNaN(Number(t))) return null; let n = Number(t); if (n <= 1 && !/%/.test(String(v))) n *= 100; return Math.max(0, Math.min(100, n)); };
const firstOf = (name) => { const t = cell(name); if (t.includes(",")) return cell(t.split(",")[1]).split(" ")[0] || t; return t.split(" ")[0]; };
async function saveExam(quiet){
  const title = $("#exTitle").value.trim() || E.title || "Exam " + isoDate(Date.now());
  E.title = title; $("#exTitle").value = title; if (!E.id) E.id = rid("x");
  const doc = { kind: "exam", id: E.id, title: title.slice(0, 200), courseId: E.courseId || "", course: E.course || "", level: $("#exLevel").value,
    questions: E.questions.slice(0, 300).map(q => ({ n: q.n, text: clip(q.text || "", 400), topic: clip(q.topic || "", 120), key: clip(q.key || "", 40), pct: q.pct == null ? null : Math.round(q.pct * 10) / 10, objective: clip(q.objective || "", 200), concept: clip(q.concept || "", 160), bloom: q.bloom || "", ref: clip(q.ref || "", 240), maps: (q.maps || []).slice(0, 8).map(m => ({ source: clip(m.source, 160), item: clip(m.item, 300) })) })),
    students: E.students.slice(0, 400), analyzedAt: E.analyzedAt || null, updatedAt: Date.now() };
  try { await store.put(doc); if (!quiet) setStatus("#exQStatus", "Exam saved.", "ok"); return true; }
  catch (e){ setStatus("#exQStatus", e?.code === "quota_exceeded" ? "Storage is full. Delete an old exam and try again." : "Couldn't save the exam. Try again.", "err"); return false; }
}
function exLoad(d){
  E = d ? { ...newExam(), ...clone(d) } : newExam();
  $("#exTitle").value = E.title || ""; $("#exLevel").value = E.level || ""; $("#exDel").hidden = !E.id;
  $("#exQMap").replaceChildren(); $("#exRMap").replaceChildren(); EX.qTbl = EX.rTbl = null;
  ["#exQStatus", "#exRStatus", "#exAStatus", "#exOStatus", "#exDlStatus"].forEach(s => setStatus(s, ""));
  renderEX();
}
$("#exSel").addEventListener("change", (e) => exLoad(byId(e.target.value) || null));
$("#exNew").addEventListener("click", () => { exLoad(null); $("#exTitle").focus(); });
arm($("#exDel"), async () => { if (!E.id) return; try { await store.remove(E.id); exLoad(null); setStatus("#exQStatus", "Exam deleted.", "ok"); } catch { setStatus("#exQStatus", "Couldn't delete.", "err"); } });
$("#exTitle").addEventListener("change", () => { E.title = $("#exTitle").value.trim(); if (E.id) saveExam(true); });

function topicStats(){
  const m = new Map();
  for (const q of E.questions){
    const name = (q.topic || "").trim() || "Not yet sorted"; const k = norm(name);
    const t = m.get(k) || { topic: name, qs: [], pcts: [], refs: new Set(), concepts: [] };
    t.qs.push(q.n); if (q.pct != null) t.pcts.push(q.pct); if (q.ref) t.refs.add(q.ref); if (q.concept) t.concepts.push(q.concept); m.set(k, t);
  }
  return [...m.values()].map(t => ({ topic: t.topic, qs: t.qs, n: t.qs.length, pct: mean(t.pcts), refs: [...t.refs], concepts: t.concepts })).sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101) || b.n - a.n);
}
function coverage(){
  const m = new Map();
  for (const q of E.questions) for (const x of (q.maps || [])){
    const k = x.source + "|" + norm(x.item); const c = m.get(k) || { source: x.source, item: x.item, qs: [], pcts: [] };
    c.qs.push(q.n); if (q.pct != null) c.pcts.push(q.pct); m.set(k, c);
  }
  return [...m.values()].map(c => ({ ...c, pct: mean(c.pcts) })).sort((a, b) => a.source.localeCompare(b.source) || String(a.item).localeCompare(String(b.item), undefined, { numeric: true }));
}
function studentScore(s){ const ans = s.r.split("").filter(x => x !== "-"); return { right: ans.filter(x => x === "1").length, of: ans.length }; }
function renderEX(){
  if ($("#v-exams").hidden) return;
  const c = curCourse();
  const list = K("exam").filter(x => !c || !x.courseId || x.courseId === c.id).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  fillSelect($("#exSel"), [["", list.length ? "Choose an exam…" : "No exams saved yet"], ...list.map(x => [x.id, x.title + (x.course ? " · " + x.course : "")])], E.id || "");
  $("#exDel").hidden = !E.id;
  const hasPct = E.questions.some(q => q.pct != null);
  $("#exMeta").textContent = E.questions.length ? `${E.questions.length} questions` : "";
  $("#exRMeta").textContent = E.students.length ? `${E.students.length} students · class average ${pctFmt(mean(E.students.map(s => { const x = studentScore(s); return x.of ? x.right / x.of * 100 : 0; })))}` : "";
  renderChecklist($("#exLib"), libItems(READING_TYPES, E.courseId || undefined));
  renderChecklist($("#exMapSrc"), mapSources(byId(E.courseId) || c));
  /* topics */
  const ts = topicStats(); const box = $("#exTopics");
  if (!E.questions.length) box.replaceChildren(h("p", { class: "empty" }, "Load questions, then click Analyze exam. Topics and class performance show here."));
  else box.replaceChildren(table(["Topic", "Questions", hasPct ? "Class correct" : "", hasPct ? "" : "", "Where to review"], ts.map(t => [t.topic, String(t.n), hasPct ? pctFmt(t.pct) : "", hasPct && t.pct != null ? barCell(t.pct) : "", t.refs.join("; ")]), [1, 2]));
  $("#exTMeta").textContent = E.analyzedAt ? "Analyzed " + fmtDate(E.analyzedAt) : (E.questions.length ? "Not analyzed yet" : "");
  /* question detail */
  const qt = h("table", { class: "data" });
  qt.append(h("thead", null, h("tr", null, ["#", "Topic", "What it tests", "Level", "Correct", "Where to review", "Mapped to"].map((x, i) => h("th", { class: i === 4 ? "num" : "" }, x)))));
  qt.append(h("tbody", null, E.questions.map(q => {
    const ti = h("input", { type: "text", value: q.topic || "", "aria-label": "Topic for question " + q.n });
    ti.addEventListener("change", () => { q.topic = ti.value.trim(); saveExam(true); renderEX(); });
    return h("tr", null, h("td", null, String(q.n)), h("td", null, ti), h("td", { class: "small" }, q.concept || clip(q.text || "", 90)), h("td", { class: "small" }, q.bloom || ""), h("td", { class: "num" }, pctFmt(q.pct)), h("td", { class: "small" }, q.ref || ""), h("td", { class: "small" }, (q.maps || []).map(m => `${m.source}: ${m.item}`).join(" | ")));
  })));
  $("#exQTable").replaceChildren(E.questions.length ? qt : h("p", { class: "empty" }, "No questions loaded."));
  const cov = coverage();
  $("#exCov").replaceChildren(cov.length ? table(["Source", "Objective or competency", "Questions", "Class correct"], cov.map(x => [x.source, x.item, x.qs.join(", "), pctFmt(x.pct)]), [3]) : h("p", { class: "empty" }, "Tick at least one mapping source under Analyze, then run the analysis."));
  /* study outline controls */
  const aud = $("#exAud").value;
  $("#exStudentWrap").hidden = aud !== "student";
  fillSelect($("#exStudent"), E.students.length ? E.students.map((s, i) => [String(i), s.name]) : [["", "Load student results first"]]);
  $("#exNums").closest("label").hidden = aud === "class";
  renderOutputs($("#exSaved"), $("#exSavedCount"), $("#exSavedDl"), ["study"], EX.out);
}
LISTS.push(renderEX);
$("#exAud").addEventListener("change", renderEX);

/* Questions file */
function applyQuestions(tbl, m){
  if (m.text == null && m.topic == null){ setStatus("#exQStatus", "Choose the column that holds the question text, or the topic.", "err"); return; }
  const qs = tbl.rows.map((r, i) => {
    const nRaw = m.n != null ? String(r[m.n]).match(/\d+/) : null;
    return { n: nRaw ? Number(nRaw[0]) : i + 1, text: m.text != null ? r[m.text] : "", topic: m.topic != null ? r[m.topic] : "", key: m.key != null ? r[m.key] : "", pct: m.pct != null ? pctVal(r[m.pct]) : null, objective: m.objective != null ? r[m.objective] : "", maps: [] };
  }).filter(q => q.text || q.topic);
  if (!qs.length){ setStatus("#exQStatus", "No questions were found with those columns.", "err"); return; }
  if (new Set(qs.map(q => q.n)).size !== qs.length) qs.forEach((q, i) => { q.n = i + 1; });
  E.questions = qs; E.students = []; E.analyzedAt = null; $("#exQMap").replaceChildren();
  saveExam(true).then(ok => { if (ok) setStatus("#exQStatus", `${qs.length} questions loaded and saved. Add student results, or go straight to Analyze.`, "ok"); });
  renderEX();
}
wireDrop("#exQDrop", "#exQBtn", "#exQFile", async (f) => {
  setStatus("#exQStatus", "Reading " + f.name + "…");
  if (!$("#exTitle").value.trim()) $("#exTitle").value = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  try {
    if (/\.(csv|xlsx|xls)$/i.test(f.name)){
      const sheets = await readSheets(f); const tbl = toTable(sheets[0]?.rows || []);
      if (!tbl){ setStatus("#exQStatus", "No rows were found in that file.", "err"); return; }
      EX.qTbl = tbl;
      const g = guessCols(tbl.headers, { pct: /%|percent|pct|p[- ]?value|difficulty/i, n: /^(q(uestion)?\s*(#|no\.?|num(ber)?)|#|item\s*(#|no\.?|number)|no\.?|number|q)$/i, text: /question|stem|item|prompt/i, topic: /topic|category|content|concept|area|tag|domain/i, key: /answer|key|^correct$/i, objective: /objective|outcome|clo|slo|competenc/i });
      mapUI($("#exQMap"), tbl, [["n", "Question number"], ["text", "Question text"], ["topic", "Topic (if you have one)"], ["key", "Correct answer"], ["pct", "Percent correct"], ["objective", "Objective (if listed)"]], g, (m) => applyQuestions(tbl, m), "Use these columns");
      setStatus("#exQStatus", "Check the column matches below, then click Use these columns.");
    } else {
      if (!S.sample){ setStatus("#exQStatus", "Reading questions from Word or PDF needs Claude. Open this page inside Claude, or upload Excel or CSV.", "err"); return; }
      const text = (await extractFile(f, false)).text;
      await runGen({ goBtn: $("#exQBtn"), statusSel: "#exQStatus", work: async (signal) => {
        const out = await S.sample.json(`List every exam question in this document as data. For each: "n" (its number), "text" (the question stem only, without the answer choices, at most 60 words, copied closely), "key" (the correct answer letter or text only if the document marks it, otherwise an empty string).
Reply with only a JSON array: [{"n":1,"text":"","key":""}]

EXAM DOCUMENT:
${clip(text, 60000)}`, { signal, cache: false });
        const qs = (Array.isArray(out) ? out : []).map((q, i) => ({ n: Number(q?.n) || i + 1, text: cell(q?.text), topic: "", key: cell(q?.key), pct: null, objective: "", maps: [] })).filter(q => q.text);
        if (!qs.length) fail("No questions were found in that file. Try Excel or CSV with one question per row.");
        if (new Set(qs.map(q => q.n)).size !== qs.length) qs.forEach((q, i) => { q.n = i + 1; });
        E.questions = qs; E.students = []; E.analyzedAt = null; await saveExam(true); renderEX();
        return `${qs.length} questions read from ${f.name} and saved.`;
      } });
    }
  } catch (err){ setStatus("#exQStatus", err.message || "Couldn't read that file.", "err"); }
});

/* Results file */
function applyResults(tbl, m){
  if (m.name == null){ setStatus("#exRStatus", "Choose the student name column.", "err"); return; }
  if (m.firstq == null || m.lastq == null || m.lastq < m.firstq){ setStatus("#exRStatus", "Choose the first and last question columns.", "err"); return; }
  const qcols = []; for (let c = m.firstq; c <= m.lastq; c++) if (c !== m.name && c !== m.last) qcols.push(c);
  const nums = qcols.map(c => { const mm = String(tbl.headers[c]).match(/(\d+)/); return mm ? Number(mm[1]) : null; });
  if (!E.questions.length) E.questions = qcols.map((c, i) => ({ n: nums.every(x => x != null) && new Set(nums).size === nums.length ? nums[i] : i + 1, text: "", topic: "", key: "", pct: null, objective: "", maps: [] }));
  const byNum = nums.every(x => x != null) && new Set(nums).size === nums.length && nums.filter(n => E.questions.some(q => q.n === n)).length >= Math.min(nums.length, E.questions.length) * 0.8;
  const colFor = E.questions.map((q, i) => byNum ? (nums.indexOf(q.n) >= 0 ? qcols[nums.indexOf(q.n)] : null) : (qcols[i] ?? null));
  const rows = tbl.rows.filter(r => { const nm = r[m.name]; return nm && !/^(average|mean|median|total|points possible|answer key|key|class|max|min|std)/i.test(nm); });
  const judge = colFor.map((c, i) => {
    if (c == null) return null;
    const vals = rows.map(r => r[c]).filter(v => v !== "");
    const numeric = vals.length > 0 && vals.every(v => !isNaN(Number(v)));
    const key = E.questions[i].key;
    if (!numeric && key) return (v) => norm(v) === norm(key);
    if (numeric){ const mx = Math.max(0, ...vals.map(Number)); return (v) => v !== "" && mx > 0 && Number(v) >= mx; }
    return (v) => /^(correct|true|yes|y|right|✓|✔)$/i.test(v);
  });
  const students = rows.map(r => ({ name: clip(cell([r[m.name], m.last != null ? r[m.last] : ""].filter(Boolean).join(" ")), 80), r: colFor.map((c, i) => c == null ? "-" : (judge[i](r[c]) ? "1" : "0")).join("") })).slice(0, 400);
  if (!students.length){ setStatus("#exRStatus", "No student rows were found.", "err"); return; }
  E.students = students;
  E.questions.forEach((q, i) => { const a = students.map(s => s.r[i]).filter(x => x !== "-"); if (a.length) q.pct = a.filter(x => x === "1").length / a.length * 100; });
  $("#exRMap").replaceChildren();
  const unmatched = colFor.filter(c => c == null).length;
  saveExam(true).then(ok => { if (ok) setStatus("#exRStatus", `Results loaded for ${students.length} students across ${colFor.length - unmatched} questions.${unmatched ? " " + unmatched + " question(s) had no matching column." : ""} Check the class average above against your gradebook.`, "ok"); });
  renderEX();
}
wireDrop("#exRDrop", "#exRBtn", "#exRFile", async (f) => {
  setStatus("#exRStatus", "Reading " + f.name + "…");
  try {
    const tbl = toTable((await readSheets(f))[0]?.rows || []);
    if (!tbl){ setStatus("#exRStatus", "No rows were found in that file.", "err"); return; }
    const g = guessCols(tbl.headers, { name: /^(student(\s*name)?|name|full\s*name|first(\s*name)?)$/i, last: /^(last(\s*name)?|surname)$/i });
    const qi = tbl.headers.map((hd, i) => /^(q(uestion)?\s*)?#?\s*\d+\b/i.test(hd) ? i : -1).filter(i => i >= 0);
    if (qi.length){ g.firstq = qi[0]; g.lastq = qi[qi.length - 1]; }
    mapUI($("#exRMap"), tbl, [["name", "Student name (or first name)"], ["last", "Last name (optional)"], ["firstq", "First question column"], ["lastq", "Last question column"]], g, (m) => applyResults(tbl, m), "Score these results");
    setStatus("#exRStatus", "Check the column matches below, then click Score these results.");
  } catch (err){ setStatus("#exRStatus", err.message || "Couldn't read that file.", "err"); }
});

/* Analyze */
$("#exAnalyze").addEventListener("click", () => runGen({ goBtn: $("#exAnalyze"), stopBtn: $("#exAStop"), statusSel: "#exAStatus", work: async (signal) => {
  if (!E.questions.length) fail("Load the exam questions first.");
  if (!E.questions.some(q => q.text || q.topic)) fail("The questions have no text or topics, so there is nothing to analyze. Upload a questions file with the question text.");
  const refs = checkedItems($("#exLib")); const maps = checkedItems($("#exMapSrc"));
  const c = byId(E.courseId) || curCourse(); const lk = levelKey(c, $("#exLevel").value);
  const chunks = []; for (let i = 0; i < E.questions.length; i += 40) chunks.push(E.questions.slice(i, i + 40));
  const known = () => [...new Set(E.questions.map(q => (q.topic || "").trim()).filter(Boolean))].slice(0, 60);
  let done = 0;
  for (const part of chunks){
    setStatus("#exAStatus", `Analyzing questions ${done + 1} to ${done + part.length} of ${E.questions.length}…`);
    const out = await S.sample.json(`You are helping a nursing professor analyze an exam for teaching and for program reporting.
${levelLine(lk)}

QUESTIONS (number | percent of the class correct, if known | professor's topic, if given | question text)
${part.map(q => `${q.n} | ${q.pct == null ? "?" : Math.round(q.pct) + "%"} | ${q.topic || "-"} | ${clip(q.text || "(no text)", 500)}${q.objective ? " | listed objective: " + q.objective : ""}`).join("\n")}

TOPIC NAMES ALREADY IN USE (reuse one of these exactly when it fits, so questions group together): ${known().join("; ") || "(none yet)"}

REFERENCE LIBRARY (the only sources you may point students to)
${libBlock(refs, "R", 30000)}

MAPPING SOURCES (for the professor's reporting only)
${libBlock(maps, "M", 24000)}

For each question return:
- "n": the question number.
- "topic": a short content area, 2 to 5 words. Keep the professor's topic when one is given.
- "concept": the specific idea being tested, 12 words or fewer. Do not restate the question and do not reveal the answer.
- "level": one of Remember, Understand, Apply, Analyze, Evaluate.
- "ref": the single best source in the reference library for reviewing this, written as "R#" or "R#: chapter or section". Name a chapter or section ONLY if it appears in that source's saved contents. Use "" if no source fits or the library is empty.
- "maps": up to two entries per mapping source, each {"s":"M#","item":"the objective, domain, or competency copied exactly from that source"}. Use [] when nothing fits or there are no mapping sources.
Never invent a title, chapter, page, objective, or competency. Copy only from the text provided above.
Reply with only a JSON array: [{"n":1,"topic":"","concept":"","level":"","ref":"","maps":[{"s":"M1","item":""}]}]`, { signal, cache: false });
    const arr = Array.isArray(out) ? out : (Array.isArray(out?.questions) ? out.questions : []);
    for (const x of arr){
      const q = E.questions.find(y => y.n === Number(x?.n)); if (!q) continue;
      if (!(q.topic || "").trim()) q.topic = cell(x.topic);
      q.concept = cell(x.concept); q.bloom = ["Remember", "Understand", "Apply", "Analyze", "Evaluate"].find(b => norm(b) === norm(x.level)) || "";
      const rm = String(x.ref || "").match(/^R(\d+)\s*:?\s*(.*)$/i); const src = rm ? refs[Number(rm[1]) - 1] : null;
      q.ref = src ? src.title + (rm[2] && src.text ? ", " + cell(rm[2]) : "") : "";
      q.maps = (Array.isArray(x.maps) ? x.maps : []).map(m => { const mm = String(m?.s || "").match(/^M(\d+)$/i); const s = mm ? maps[Number(mm[1]) - 1] : null; return s && cell(m.item) ? { source: s.title, item: cell(m.item) } : null; }).filter(Boolean).slice(0, 8);
    }
    done += part.length;
  }
  E.analyzedAt = Date.now(); await saveExam(true); renderEX();
  return `Analysis done: ${topicStats().length} topics across ${E.questions.length} questions. Fix any topic name in the question detail; changes save as you go.`;
} }));

/* Study outlines */
function outlinePrompt(studentIdx){
  const c = byId(E.courseId) || curCourse(); const lk = levelKey(c, $("#exLevel").value);
  const ts = topicStats(); const hasPct = ts.some(t => t.pct != null); const thr = num($("#exThresh").value) ?? 75;
  const s = studentIdx != null ? E.students[studentIdx] : null; let who, data;
  if (s){
    const sc = studentScore(s);
    const per = ts.map(t => { const idx = t.qs.map(n => E.questions.findIndex(q => q.n === n)); const missed = idx.filter(i => s.r[i] === "0"); return { ...t, missed: missed.map(i => E.questions[i]), of: idx.filter(i => s.r[i] !== "-").length }; });
    const weak = per.filter(t => t.missed.length).sort((a, b) => b.missed.length / (b.of || 1) - a.missed.length / (a.of || 1));
    const strong = per.filter(t => t.of && !t.missed.length).map(t => t.topic);
    who = `ONE STUDENT. First name: ${firstOf(s.name)}. Score: ${sc.right} of ${sc.of} correct.`;
    data = `TOPICS THIS STUDENT MISSED (most missed first)\n${weak.map(t => `- ${t.topic}: missed ${t.missed.length} of ${t.of}. Ideas tested: ${[...new Set(t.missed.map(q => q.concept).filter(Boolean))].join("; ") || "(not analyzed)"}${$("#exRefs").checked && t.refs.length ? ". Where to review: " + t.refs.join("; ") : ""}${$("#exNums").checked ? ". Question numbers: " + t.missed.map(q => q.n).join(", ") : ""}`).join("\n") || "(none: every question was correct)"}\n\nTOPICS THIS STUDENT GOT FULLY RIGHT: ${strong.join("; ") || "(none)"}`;
  } else {
    const focus = hasPct ? ts.filter(t => t.pct != null && t.pct < thr) : ts;
    who = `THE WHOLE CLASS.${E.students.length ? " " + E.students.length + " students took the exam." : ""}`;
    data = hasPct
      ? `TOPICS TO REVIEW FIRST (class below ${thr}% correct, weakest first)\n${focus.map(t => `- ${t.topic}: ${Math.round(t.pct)}% of answers correct across ${t.n} question${t.n === 1 ? "" : "s"}. Ideas tested: ${[...new Set(t.concepts)].slice(0, 6).join("; ") || "(not analyzed)"}${$("#exRefs").checked && t.refs.length ? ". Where to review: " + t.refs.join("; ") : ""}`).join("\n") || "(none: every topic was at or above the line)"}\n\nTOPICS THE CLASS HANDLED WELL: ${ts.filter(t => t.pct != null && t.pct >= thr).map(t => t.topic).join("; ") || "(none)"}`
      : `NO RESULTS ARE LOADED, so treat this as a study guide for the exam content, weighted by how many questions each topic has.\nTOPICS ON THE EXAM\n${ts.map(t => `- ${t.topic}: ${t.n} question${t.n === 1 ? "" : "s"}. Ideas tested: ${[...new Set(t.concepts)].slice(0, 6).join("; ") || "(not analyzed)"}${$("#exRefs").checked && t.refs.length ? ". Where to review: " + t.refs.join("; ") : ""}`).join("\n")}`;
  }
  return `You are drafting a study outline a nursing professor will give to ${s ? "one student" : "the class"} ${hasPct ? "after" : "about"} an exam.

EXAM: ${E.title}${c ? " | Course: " + courseLabel(c) : ""}
${levelLine(lk)}
WRITTEN FOR: ${who}

${data}
${$("#exTips").checked ? "\nSTUDY STRATEGIES THE PROFESSOR TEACHES (apply the ones that fit, tied to the specific topics above; do not just list them):\n" + strategiesText() : ""}
${$("#exAI").checked ? "\nUSING AI TO STUDY (include a short section in the professor's words, based on this):\n" + aiText(lk) : ""}
${$("#exNotes").value.trim() ? "\nPROFESSOR'S NOTES (follow them):\n" + clip($("#exNotes").value.trim(), 1500) : ""}

WRITE THE OUTLINE
1. Open with two or three honest, encouraging sentences${s ? " to this student, naming something they did well" : ""}. No generic praise.
2. "What to review first": the weak topics in priority order. For each, say what to focus on and why it matters for practice${$("#exRefs").checked ? ", and where to read, using only the sources listed for that topic" : ""}.
3. "How to study it": specific actions for the next one to two weeks, matched to these topics.
${$("#exAI").checked ? '4. "Using AI to study": the short section described above.\n' : ""}Close with one sentence that expects growth.
${$("#exHide").checked ? "Keep the exam secure: do not quote, paraphrase, or hint at any question or answer choice. Talk about topics and ideas only." : ""}
Do not state percentages or scores${s ? " other than the student's own total if it helps" : ""}. Do not mention objectives, domains, or competency mapping.
Keep it to about ${s ? "250 to 350" : "300 to 450"} words. Use the three plain headings above as short lines of their own.

${msgRules({ to: s ? "this student" : "the class", noNames: !s, quote: $("#exQuote").checked, lists: true })}
Reply with only the outline text.`;
}
$("#exWrite").addEventListener("click", () => runGen({ goBtn: $("#exWrite"), stopBtn: $("#exOStop"), statusSel: "#exOStatus", work: async (signal) => {
  if (!E.questions.length) fail("Load the exam questions first.");
  if (!E.questions.some(q => (q.topic || "").trim())) fail("Click Analyze exam first so the questions are sorted into topics.");
  const aud = $("#exAud").value; const meta0 = { courseId: E.courseId || "", course: E.course || "" };
  if (aud === "class"){
    const ttl = `${E.title}: study outline for the class`; EX.out.show("", ttl, meta0);
    const r = await S.sample(outlinePrompt(null), { signal, cache: false, onText: ({ text }) => EX.out.stream(text) });
    EX.out.show((r.text || "").trim(), ttl, meta0); return "Written. Edit it, then copy or save.";
  }
  if (!E.students.length) fail("Load student results first to write an outline for a student.");
  if (aud === "student"){
    const i = Number($("#exStudent").value); const s = E.students[i]; if (!s) fail("Choose a student.");
    const ttl = `${E.title}: study outline for ${s.name}`; const meta = { ...meta0, student: s.name }; EX.out.show("", ttl, meta);
    const r = await S.sample(outlinePrompt(i), { signal, cache: false, onText: ({ text }) => EX.out.stream(text) });
    EX.out.show((r.text || "").trim(), ttl, meta); return "Written. Edit it, then copy or save.";
  }
  let n = 0;
  for (let i = 0; i < E.students.length; i++){
    const s = E.students[i]; setStatus("#exOStatus", `Writing outline ${i + 1} of ${E.students.length} (${s.name})…`);
    const r = await S.sample(outlinePrompt(i), { signal, cache: false });
    const now = Date.now();
    await store.put({ kind: "output", id: rid("o"), type: "study", title: `${E.title}: study outline for ${s.name}`.slice(0, 200), text: (r.text || "").trim().slice(0, 40000), courseId: meta0.courseId, course: meta0.course, student: s.name, createdAt: now, updatedAt: now });
    n++;
  }
  return `${n} outlines written and saved below. Open any one to review it before you send it.`;
} }));

/* Faculty report on the exam */
function examModel(){
  const ts = topicStats(); const cov = coverage(); const hasPct = E.questions.some(q => q.pct != null);
  const scores = E.students.map(s => { const x = studentScore(s); return x.of ? x.right / x.of * 100 : null; }).filter(x => x != null);
  const blocks = [{ h: "Summary" }, { table: { head: ["Measure", "Value"], rows: [["Questions", E.questions.length], ["Students", E.students.length || "not loaded"], ["Class average", pctFmt(mean(scores))], ["Median", pctFmt(median(scores))], ["Low to high", scores.length ? `${Math.round(Math.min(...scores))}% to ${Math.round(Math.max(...scores))}%` : "–"]] } },
    { h: "Topics" }, { table: { head: ["Topic", "Questions", "Class correct", "Where to review"], rows: ts.map(t => [t.topic, t.n, hasPct ? pctFmt(t.pct) : "", t.refs.join("; ")]) } },
    { h: "Questions" }, { table: { head: ["#", "Topic", "What it tests", "Level", "Correct", "Mapped to"], rows: E.questions.map(q => [q.n, q.topic || "", q.concept || "", q.bloom || "", pctFmt(q.pct), (q.maps || []).map(m => `${m.source}: ${m.item}`).join(" | ")]) } }];
  if (cov.length) blocks.push({ h: "Objective and Essentials coverage" }, { table: { head: ["Source", "Objective or competency", "Questions", "Class correct"], rows: cov.map(x => [x.source, x.item, x.qs.join(", "), pctFmt(x.pct)]) } });
  const sheets = [
    { name: "Questions", aoa: [["#", "Question", "Topic", "What it tests", "Level", "Percent correct", "Where to review", "Mapped to"], ...E.questions.map(q => [q.n, q.text || "", q.topic || "", q.concept || "", q.bloom || "", q.pct == null ? "" : Math.round(q.pct * 10) / 10, q.ref || "", (q.maps || []).map(m => `${m.source}: ${m.item}`).join(" | ")])] },
    { name: "Topics", aoa: [["Topic", "Questions", "Question numbers", "Percent correct", "Where to review"], ...ts.map(t => [t.topic, t.n, t.qs.join(", "), t.pct == null ? "" : Math.round(t.pct * 10) / 10, t.refs.join("; ")])] }];
  if (cov.length) sheets.push({ name: "Coverage", aoa: [["Source", "Objective or competency", "Questions", "Question numbers", "Percent correct"], ...cov.map(x => [x.source, x.item, x.qs.length, x.qs.join(", "), x.pct == null ? "" : Math.round(x.pct * 10) / 10])] });
  if (E.students.length) sheets.push({ name: "Students", aoa: [["Student", "Correct", "Out of", "Percent", "Missed questions", "Topics to review"], ...E.students.map(s => { const x = studentScore(s); const missed = E.questions.filter((q, i) => s.r[i] === "0"); return [s.name, x.right, x.of, x.of ? Math.round(x.right / x.of * 1000) / 10 : "", missed.map(q => q.n).join(", "), [...new Set(missed.map(q => q.topic).filter(Boolean))].join("; ")]; })] });
  return { model: { title: "Exam analysis: " + (E.title || "Exam"), subtitle: [E.course, "for faculty use, not for students", "exported " + fmtDate(Date.now())].filter(Boolean).join(" · "), blocks }, sheets };
}
$$("[data-exdl]").forEach(b => b.addEventListener("click", () => {
  if (!E.questions.length){ setStatus("#exDlStatus", "Load an exam first.", "err"); return; }
  const { model, sheets } = examModel(); downloadDoc(b.dataset.exdl, model, sheets, "Exam analysis - " + (E.title || "Exam"), $("#exDlStatus"));
}));
