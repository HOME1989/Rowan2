
/* ---------- Message types: built in plus your own ---------- */
const CF_KINDS = [
  ["class", "Feedback on the graded work", "Give feedback on this graded work: two or three specific things done well, the two or three most common gaps, and concrete next steps for the next piece of work."],
  ["challenge", "Challenge: push for meaning and depth", "Challenge them to move past simply completing the assignment. Push them to work out what their findings mean and why each part of the work is there. Where something was commonly missing or left as 'normal', ask what they would expect to see. Be positive and motivating, and make it clear you expect growth."],
  ["glows", "Glows and grows", "Write two short parts: what is glowing in this work (specific strengths), and where to grow (specific gaps with one action each)."],
  ["top3", "Three takeaways", "Give exactly three takeaways from this work that matter most for their development, each with one sentence on why and one on what to do next."],
  ["mistakes", "Common mistakes and how to fix them", "Name the most common mistakes in this work and, for each, show how to fix it next time. Be practical and non-judgmental."],
  ["exemplar", "What strong work looked like", "Describe what the strongest work did, without naming or quoting anyone, so every student can see the target. Then say what separates good from strong."],
  ["questions", "Questions to think about", "Turn the patterns in this work into four to six pointed questions that push deeper thinking. Introduce them briefly and say they are for reflection."],
  ["checklist", "Checklist for the next assignment", "Turn the common gaps into a short checklist students can use before submitting the next piece of work, with one line of encouragement."],
  ["practice", "Connect it to practice", "Connect what you saw in this work to real clinical practice: why the strengths matter for patients, and what the gaps would cost in a real encounter."],
  ["criteria", "Walk through the rubric criteria", "Go criterion by criterion through the rubric averages below (without numbers): what the group did well on each and how to improve the weaker ones."],
  ["objectives", "Tie it to the course objectives", "Relate the patterns in this work to the course objectives listed below: where the group is meeting them and where it is not yet."],
  ["video", "Talking points for a short video", "Write talking points the professor can read aloud in a two-minute video: a warm opening, three points, and a close. Spoken style, short sentences."],
  ["letter", "A letter to the class", "Write a personal letter from the professor reflecting on this body of work: honest, warm, and expecting more."],
  ["midcourse", "Mid-course check-in", "Write a mid-course check-in: where they stand so far, what is going well, and the one or two habits to build for the rest of the course."],
  ["wrap", "End-of-course summary", "Write an end-of-course summary: what was accomplished across the work, how they grew, and what to carry into the next course and into practice."],
  ["themes", "Themes I am seeing", "Name the three or four themes running through this work, good and bad, and what each one says about where the group is in its development."],
  ["encourage", "Encouragement and motivation", "Encourage them. Acknowledge the effort and the workload honestly, name real progress, and push them to keep learning for practice and not only to finish assignments."],
  ["preview", "Getting ready for the next one", "Prepare them for the next piece of this kind of work: what to carry forward, what to do differently, and how to start."],
  ["pearls", "Clinical pearls", "Pull out three to five clinical pearls that this work brings up, each stated plainly with why it matters for patients."],
  ["evidence", "Using evidence and sources", "Coach them on evidence: how well sources were chosen and used, what counts as a strong source at this level, and how to tie evidence to their reasoning."],
  ["writing", "Writing and APA coaching", "Coach them on professional writing and APA: the most common problems and a quick fix for each. Keep it practical and brief."],
  ["professional", "Professional growth and habits", "Speak to their growth as professionals: the habits this work shows, the ones to build, and how those habits carry into practice."],
  ["studytips", "How to study and prepare", "Give study and preparation advice that fits this kind of work and the gaps you saw, with specific actions for the coming week."],
  ["expectations", "Resetting expectations", "Kindly and clearly reset expectations: what the directions asked for, where the work fell short of them, and exactly what you expect to see next time."],
  ["custom", "Custom (use my notes below)", "Follow the professor's notes below for what this message should do."]
];
const WORK_TYPES = ["Discussion board", "Journal or reflection", "Paper or essay", "Case study", "Clinical write-up or SOAP note", "Care plan or treatment plan", "Presentation or colloquium", "Group project", "Simulation or skills check-off", "Clinical hours or practicum", "Quiz", "Exam", "Capstone or DNP project", "Other"];
function examBrief(ex){
  if (!ex) return "";
  const m = new Map(); for (const q of ex.questions || []){ const k = norm(q.topic || "Not sorted"); const t = m.get(k) || { topic: q.topic || "Not sorted", n: 0, pcts: [], concepts: [] }; t.n++; if (q.pct != null) t.pcts.push(q.pct); if (q.concept) t.concepts.push(q.concept); m.set(k, t); }
  const ts = [...m.values()].map(t => ({ ...t, pct: mean(t.pcts) })).sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101));
  const sc = (ex.students || []).map(s => { const a = s.r.split("").filter(x => x !== "-"); return a.length ? a.filter(x => x === "1").length / a.length * 100 : null; }).filter(x => x != null);
  return `EXAM: ${ex.title}. ${(ex.questions || []).length} questions${sc.length ? "; " + sc.length + " students; class average " + Math.round(mean(sc)) + "%" : "; results not loaded"}.\nTopics, weakest first (for your understanding; never quote percentages, question wording, or answers):\n` + ts.map(t => `- ${t.topic}: ${t.n} question${t.n === 1 ? "" : "s"}${t.pct != null ? ", " + Math.round(t.pct) + "% correct" : ""}${t.concepts.length ? ". Ideas tested: " + [...new Set(t.concepts)].slice(0, 5).join("; ") : ""}`).join("\n");
}
const AN_KINDS = [
  ["week", "The week ahead", "Preview the week ahead: what the class will cover, what to read or watch and what to look for in it, what is due, and one piece of encouragement."],
  ["reading", "What to focus on in the readings", "Help students read with purpose this week: what to focus on in the assigned readings and materials, the questions to keep in mind while reading, and how it connects to practice."],
  ["assignment", "Assignment reminder and tips", "Remind students about the work that is due and give practical tips for doing it well, including the most common mistake to avoid."],
  ["encourage", "Encouragement", "Encourage the class. Acknowledge the workload honestly, name the growth you expect, and push them to keep learning for practice and not only to finish assignments."],
  ["examprep", "Getting ready for an exam", "Help the class prepare for an upcoming exam: what to review, how to study it over the next several days, and a steadying word."],
  ["afterexam", "After an exam", "Follow up after an exam: put the result in perspective, tell them how to review what they missed, and point to what comes next."],
  ["welcome", "Welcome to the course", "Welcome the class to the course: what the course is about, how it is organized, what you expect from them, and how to reach you."],
  ["recap", "Recap of last week", "Recap last week: what the class worked on, the key ideas to keep, and how they lead into this week."],
  ["boards", "Certification exam connection", "Connect this week's material to the certification exam and to practice: which kinds of questions it prepares them for and how to study it. Use only the standards and blueprints provided, if any."],
  ["custom", "Custom (use my notes below)", "Follow the professor's notes below for what this message should do."]
];
const kindList = (where) => where === "class" ? CF_KINDS : where === "talk" ? SI_KINDS : AN_KINDS;
function kindOptions(where){ return kindList(where).map(k => [k[0], k[1]]).concat(K("mtype").filter(m => m.where === where || m.where === "both").sort(byName).map(m => ["my:" + m.id, "My type: " + m.name])); }
function kindInstr(where, v){ if (String(v).startsWith("my:")) return byId(v.slice(3))?.instructions || ""; const l = kindList(where); return (l.find(k => k[0] === v) || l[0])[2]; }
function lenText(wordsSel, selSel, map){ const n = num($(wordsSel).value); return n && n >= 30 ? `about ${Math.round(n)} words` : (map[$(selSel).value] || map.medium); }

/* ---------- Class and course feedback ---------- */
const CF = { out: makeComposer($("#cfOut"), { type: "class", label: "Message to students" }) };
const scoreOf = (r) => { const t = totals(r); return t.has && t.scoredAny && t.max ? t.final / t.max * 100 : null; };
function cfRecs(){
  const scope = $("#cfScope").value; if (scope === "general") return [];
  let recs = scope === "several" ? S.feedback.filter(r => $$("#cfMulti input:checked").some(i => i.value === r.assignmentTitle)) : scopeRecs(scope, $("#cfPick").value);
  const from = $("#cfFrom").value ? new Date($("#cfFrom").value + "T00:00:00").getTime() : null; const to = $("#cfTo").value ? new Date($("#cfTo").value + "T23:59:59").getTime() : null;
  if (from) recs = recs.filter(r => (r.createdAt || 0) >= from); if (to) recs = recs.filter(r => (r.createdAt || 0) <= to);
  return recs;
}
function cfAudience(recs){
  const aud = $("#cfScope").value === "general" ? "class" : $("#cfAud").value;
  if (aud === "student"){ const n = $("#cfStudent").value; return { recs: n ? recs.filter(r => norm(r.student) === norm(n)) : [], who: n, to: "this student", named: true, label: n }; }
  if (aud === "team"){
    const t = $("#cfTeam").value; const members = new Set((curRoster()?.students || []).filter(s => s.group === t).flatMap(s => [norm(showName(s)), norm(s.first)]));
    return { recs: t ? recs.filter(r => (r.group && norm(r.student) === norm(t)) || members.has(norm(r.student))) : [], who: t, to: "the members of one team, " + t, named: false, label: t };
  }
  if (aud === "band"){
    const cut = num($("#cfBand").value) ?? 80; const below = $("#cfBandDir").value === "below";
    return { recs: recs.filter(r => { const p = scoreOf(r); return p != null && (below ? p < cut : p >= cut); }), who: "", to: below ? "the students whose work needs a second pass. Do not name anyone, and do not mention any score or cut-off" : "the students whose work was strongest. Do not name anyone, and do not mention any score or cut-off; push them further", named: false, label: (below ? "below " : "at or above ") + cut + "%" };
  }
  return { recs, who: "", to: "the class", named: false, label: "whole class" };
}
function cfScopeLabel(){ const s = $("#cfScope").value; if (s === "general") return $("#cfPick").value || $("#cfType").value || curCourse()?.name || "General"; if (s === "several"){ const t = $$("#cfMulti input:checked").map(i => i.value); return t.length ? (t.length <= 2 ? t.join(" + ") : t.length + " assignments") : "No assignments ticked"; } return scopeLabel(s, $("#cfPick").value); }
function renderCF(){
  if ($("#v-feedback").hidden || $("#fb-class").hidden) return;
  const scope = $("#cfScope").value; const several = scope === "several"; const general = scope === "general";
  $("#cfPickWrap").hidden = several; $("#cfMultiWrap").hidden = !several; $("#cfDates").hidden = general; $("#cfAud").disabled = general;
  if (general){ $("#cfPickLab").textContent = "Assignment (optional)"; const ts = [...new Set(S.assignments.map(x => x.title).filter(Boolean))].sort(); fillSelect($("#cfPick"), [["", "No specific assignment"], ...ts.map(t => [t, t])], $("#cfPick")._scope === "general" ? undefined : ""); $("#cfPick")._scope = "general"; }
  else if (!several) fillScope($("#cfScope"), $("#cfPick"), $("#cfPickLab"));
  fillSelect($("#cfType"), [["", "Any type of work"], ...WORK_TYPES.map(t => [t, t])]);
  const isExam = $("#cfType").value === "Exam"; $("#cfExamWrap").hidden = !isExam;
  const cc = curCourse(); const exs = K("exam").filter(x => !cc || !x.courseId || x.courseId === cc.id).sort(byName);
  fillSelect($("#cfExam"), [["", exs.length ? "No specific exam" : "No exams saved yet"], ...exs.map(x => [x.id, x.title])]);
  const box = $("#cfMulti"); const on = new Set($$("input:checked", box).map(i => i.value));
  box.replaceChildren(...historyTitles().map(t => h("label", { class: "ck" }, h("input", { type: "checkbox", value: t, checked: on.has(t), onchange: renderCF }), `${t} (${S.feedback.filter(r => r.assignmentTitle === t).length})`)));
  fillSelect($("#cfPurpose"), kindOptions("class"));
  const recs = cfRecs(); const aud = $("#cfAud").value;
  const names = [...new Set(recs.filter(r => !r.group).map(r => (r.student || "").trim()).filter(Boolean))].sort();
  fillSelect($("#cfStudent"), names.length ? names.map(n => [n, n]) : [["", "No named students in this choice"]]);
  const teams = [...new Set((curRoster()?.students || []).map(s => s.group).filter(Boolean).concat(recs.filter(r => r.group).map(r => r.student)).filter(Boolean))].sort();
  fillSelect($("#cfTeam"), teams.length ? teams.map(n => [n, n]) : [["", "No teams found"]]);
  $("#cfStudentWrap").hidden = aud !== "student"; $("#cfTeamWrap").hidden = aud !== "team"; $("#cfBandWrap").hidden = aud !== "band";
  $("#cfLibWrap").hidden = !$("#cfRes").checked; renderChecklist($("#cfLib"), libItems(READING_TYPES));
  const a = cfAudience(recs);
  $("#cfCount").textContent = general ? "General message: no graded work needed" : `${a.recs.length} paper${a.recs.length === 1 ? "" : "s"} for ${a.label || "this choice"}`;
  $("#cfStats").replaceChildren(statsView(computeStats(a.recs)));
  renderOutputs($("#cfSaved"), $("#cfSavedCount"), $("#cfSavedDl"), ["class", "student-summary"], CF.out);
}
LISTS.push(renderCF);
["#cfType", "#cfScope", "#cfPick", "#cfAud", "#cfRes", "#cfStudent", "#cfTeam", "#cfBand", "#cfBandDir", "#cfFrom", "#cfTo"].forEach(id => $(id).addEventListener("change", renderCF));
const LEN_MSG = { short: "about 150 words", medium: "about 300 words", long: "about 500 words" };
function recLine(r, i, withText){
  const p = scoreOf(r);
  const gaps = (r.requirements || []).filter(q => q.status !== "met").map(q => `${q.item} (${q.status})`).slice(0, 6).join("; ");
  return `Paper ${i + 1} [${r.assignmentTitle || "Untitled"}]: strength: ${r.strength || "none noted"} | next step: ${r.growth || "none noted"}${p != null ? " | score " + Math.round(p) + "%" : ""}${gaps ? " | gaps: " + gaps : ""}${r.instructor_note ? " | professor's note: " + clip(r.instructor_note, 220) : ""}${withText ? "\n  Feedback already given: " + clip(String(r.feedback || "").replace(/\s+/g, " "), 1200) : ""}`;
}
function scopeAssignmentsBlock(recs){
  const titles = [...new Set(recs.map(r => r.assignmentTitle))].slice(0, 5);
  return titles.map(t => { const a = S.assignments.find(x => x.title === t); return a ? `Assignment "${t}": ${clip(a.directions, 1200)}${a.notes ? "\n  What the professor looks for: " + clip(a.notes, 400) : ""}` : `Assignment "${t}" (directions not saved)`; }).join("\n\n");
}
$("#cfGo").addEventListener("click", () => runGen({ goBtn: $("#cfGo"), stopBtn: $("#cfStop"), statusSel: "#cfStatus", doneMsg: "Written. Edit it, then copy or save.", work: async (signal) => {
  const a = cfAudience(cfRecs().sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0))); const one = a.named; const kind = $("#cfPurpose").value;
  if (one && !a.who) fail("Choose a student who has saved feedback in this choice.");
  const general = $("#cfScope").value === "general"; const wtype = $("#cfType").value; const ex = wtype === "Exam" ? byId($("#cfExam").value) : null;
  if (!general && !a.recs.length) fail("No saved feedback matches this choice. Change the choice, pick \"General\" under Based on, or write feedback for at least one paper first.");
  const ga = general ? S.assignments.find(x => x.title === $("#cfPick").value) : null;
  if (kind === "custom" && !$("#cfNotes").value.trim()) fail("For a custom message, say what you want in the notes box.");
  const used = a.recs.slice(0, one ? 20 : 80); const st = computeStats(used);
  const c = $("#cfScope").value === "course" ? byId($("#cfPick").value) : curCourse(); const lk = levelKey(c);
  const refs = $("#cfRes").checked ? checkedItems($("#cfLib")) : [];
  const label = cfScopeLabel(); const kindName = $("#cfPurpose").selectedOptions[0].textContent;
  const prompt = `You are drafting a message a university nursing professor will post to ${a.to}${general ? ". It is a general message: there is no graded work to summarize, so write from the kind of message, the type of work, and the course details below, and do not claim to have seen student work" : ", based on feedback the professor has already written on graded work"}.

WHAT THIS MESSAGE SHOULD DO
${kindInstr("class", kind)}${one ? "\nThis goes to one student. Speak to their own work across everything listed, name what is missing or underdeveloped, and ask pointed questions that push them to keep working out what it means for their practice." : ""}
${$("#cfNotes").value.trim() ? "\nPROFESSOR'S NOTES FOR THIS MESSAGE (follow them):\n" + clip($("#cfNotes").value.trim(), 2000) + "\n" : ""}
CONTEXT${wtype ? "\nType of work: " + wtype + ". Fit the message to how this kind of work is done and graded." : ""}
Covers: ${label}${c ? "\nCourse: " + courseLabel(c) : ""}${c?.notes ? "\nCourse notes: " + clip(c.notes, 600) : ""}${c?.objectives && kind === "objectives" ? "\nCourse objectives:\n" + clip(c.objectives, 2500) : ""}
${levelLine(lk)}
${one ? "Student first name: " + a.who : `Papers summarized: ${used.length}.`}

${ex ? examBrief(ex) + "\n" : ""}${general ? (ga ? `THE ASSIGNMENT\nAssignment "${ga.title}": ${clip(ga.directions, 2500)}${ga.rubric ? "\nRubric: " + clip(ga.rubric, 1200) : ""}${ga.notes ? "\nWhat the professor looks for: " + clip(ga.notes, 600) : ""}` : "") : `THE ASSIGNMENTS
${scopeAssignmentsBlock(used)}

WHAT THE PROFESSOR FOUND (${one ? "this student's papers" : "one line per paper, students not named"})
${used.map((r, i) => recLine(r, i, one)).join("\n")}`}
${!one && st.criteria.length ? "\nRUBRIC AVERAGES (lowest first; for your understanding only, never quote numbers): " + st.criteria.map(x => `${x.name} ${Math.round(x.avg)}%`).join("; ") : ""}
${refs.length ? "\nREFERENCES YOU MAY POINT TO (only these; name a chapter only if it appears in the contents):\n" + libBlock(refs, "R", 12000) : ""}
${$("#cfTips").checked ? "\nSTUDY STRATEGIES THE PROFESSOR TEACHES (work in the one or two that best fit the gaps, tied to this work):\n" + strategiesText() : ""}

Length: ${lenText("#cfWords", "#cfLen", LEN_MSG)}.
${general ? "Be concrete and useful for this type of work. Do not describe what students did, since you have not seen it; speak to what strong work looks like and how to get there." : "Base every point on patterns in the findings above. Be specific about the work itself."} Do not quote scores.

${CFO.text(lk)}
${msgRules({ to: a.to, noNames: !one, quote: $("#cfQuote").checked, lists: ["checklist", "questions", "top3", "video", "glows", "mistakes", "criteria", "pearls", "studytips", "writing"].includes(kind) || kind.startsWith("my:") })}
${one && S.settings.greeting !== "none" ? `Open with "${a.who}," on its own line.` : ""}
Reply with only the message text.`;
  const ttl = `${one ? a.who + ": " : ""}${label}${wtype && !label.includes(wtype) ? " (" + wtype + ")" : ""} · ${one ? "summary" : kindName}${!one && a.label !== "whole class" ? " · " + a.label : ""}`;
  const meta = { type: one ? "student-summary" : "class", student: one ? a.who : "", courseId: c?.id || "", course: c?.name || "" };
  CF.out.show("", ttl, meta);
  const r = await S.sample(prompt, { signal, cache: false, onText: ({ text }) => CF.out.stream(text) });
  CF.out.show((r.text || "").trim(), ttl, meta);
} }));

/* ---------- Assignment groupings: ticked lists or rules that update themselves ---------- */
const GR = { id: null };
function grRule(){ return { contains: $("#grContains").value.trim(), courseId: $("#grCourse").value, from: $("#grFrom").value, to: $("#grTo").value }; }
function groupRecs(g){
  if (!g) return [];
  if (g.mode !== "rule") return S.feedback.filter(r => (g.titles || []).includes(r.assignmentTitle));
  const ru = g.rule || {}; const keys = String(ru.contains || "").split(",").map(norm).filter(Boolean); const c = byId(ru.courseId);
  const from = ru.from ? new Date(ru.from + "T00:00:00").getTime() : null; const to = ru.to ? new Date(ru.to + "T23:59:59").getTime() : null;
  return S.feedback.filter(r => (!keys.length || keys.some(k => norm(r.assignmentTitle).includes(k) || norm(r.subject).includes(k))) && (!ru.courseId || (c && inCourse(r, c))) && (!from || (r.createdAt || 0) >= from) && (!to || (r.createdAt || 0) <= to));
}
function grDraft(){ const rule = $("#grModeRule").checked; return { mode: rule ? "rule" : "manual", titles: $$("#grTitles input:checked").map(i => i.value), rule: grRule() }; }
function grMode(){ const rule = $("#grModeRule").checked; $("#grRuleWrap").hidden = !rule; $("#grManualWrap").hidden = rule; grCount(); }
function grCount(){ const n = groupRecs(grDraft()); $("#grMatch").textContent = `${n.length} saved paper${n.length === 1 ? "" : "s"} match right now, across ${new Set(n.map(r => r.assignmentTitle)).size} assignment(s)`; }
function grLoad(g){
  GR.id = g?.id || null; $("#grName").value = g?.name || ""; $("#grHead").textContent = g ? "Edit grouping" : "New grouping"; $("#grDel").hidden = !g;
  (g?.mode === "rule" ? $("#grModeRule") : $("#grModeManual")).checked = true;
  const titles = [...new Set(historyTitles().concat(S.assignments.map(a => a.title)).filter(Boolean))].sort(); const on = new Set(g?.titles || []);
  $("#grTitles").replaceChildren(...titles.map(t => h("label", { class: "ck" }, h("input", { type: "checkbox", value: t, checked: on.has(t), onchange: grCount }), t)));
  fillSelect($("#grCourse"), [["", "Any course"], ...K("course").sort(byName).map(c => [c.id, courseLabel(c)])], g?.rule?.courseId || "");
  $("#grContains").value = g?.rule?.contains || ""; $("#grFrom").value = g?.rule?.from || ""; $("#grTo").value = g?.rule?.to || "";
  setStatus("#grStatus", ""); grMode();
}
function renderGR(){
  if ($("#v-feedback").hidden || $("#fb-groups").hidden) return;
  const gs = K("grouping").sort(byName);
  $("#grList").replaceChildren(...gs.map(g => { const n = groupRecs(g).length; return h("li", { class: g.id === GR.id ? "cur" : "" }, h("div", { style: "min-width:0" }, h("div", { class: "who" }, g.name), h("div", { class: "meta" }, `${g.mode === "rule" ? "updates itself" : "ticked list"} · ${n} paper${n === 1 ? "" : "s"}`), h("div", { class: "pre" }, g.mode === "rule" ? [g.rule?.contains ? "title has: " + g.rule.contains : "", byId(g.rule?.courseId) ? courseLabel(byId(g.rule.courseId)) : "", g.rule?.from || g.rule?.to ? `${g.rule.from || "start"} to ${g.rule.to || "now"}` : ""].filter(Boolean).join(" · ") : (g.titles || []).join(", "))),
    h("div", { class: "row" }, h("button", { class: "btn", type: "button", onclick: () => { grLoad(g); renderGR(); } }, "Edit"), h("button", { class: "btn", type: "button", onclick: () => { TABS.fb("class"); $("#cfScope").value = "grouping"; renderCF(); $("#cfPick").value = g.id; renderCF(); } }, "Write feedback"))); }));
  if (!gs.length) $("#grList").append(h("li", null, h("p", { class: "empty" }, "No groupings yet. Build one on the right, or use a shortcut below.")));
  if (!$("#grCourse").options.length) grLoad(byId(GR.id));
}
LISTS.push(renderGR);
["#grModeManual", "#grModeRule"].forEach(id => $(id).addEventListener("change", grMode));
["#grContains", "#grCourse", "#grFrom", "#grTo"].forEach(id => $(id).addEventListener("input", grCount));
$("#grNew").addEventListener("click", () => { grLoad(null); renderGR(); $("#grName").focus(); });
$("#grSave").addEventListener("click", async () => {
  const name = $("#grName").value.trim(); const d = grDraft();
  if (!name){ setStatus("#grStatus", "Give the grouping a name.", "err"); return; }
  if (d.mode === "manual" && !d.titles.length){ setStatus("#grStatus", "Tick at least one assignment.", "err"); return; }
  if (d.mode === "rule" && !d.rule.contains && !d.rule.courseId && !d.rule.from && !d.rule.to){ setStatus("#grStatus", "Set at least one rule.", "err"); return; }
  const id = GR.id || rid("g");
  try { await store.put({ kind: "grouping", id, name: name.slice(0, 200), ...d, updatedAt: Date.now() }); GR.id = id; $("#grDel").hidden = false; $("#grHead").textContent = "Edit grouping"; setStatus("#grStatus", "Saved.", "ok"); }
  catch { setStatus("#grStatus", "Couldn't save. Try again.", "err"); }
});
arm($("#grDel"), async () => { if (!GR.id) return; try { await store.remove(GR.id); grLoad(null); setStatus("#grStatus", "Deleted.", "ok"); } catch { setStatus("#grStatus", "Couldn't delete.", "err"); } });
$("#grPerCourse").addEventListener("click", async () => {
  const cs = K("course"); if (!cs.length){ setStatus("#grStatus", "Add a course in Library first.", "err"); return; }
  let n = 0; for (const c of cs){ if (K("grouping").some(g => g.mode === "rule" && g.rule?.courseId === c.id && !g.rule.contains)) continue; await store.put({ kind: "grouping", id: rid("g"), name: ("All work: " + courseLabel(c)).slice(0, 200), mode: "rule", titles: [], rule: { contains: "", courseId: c.id, from: "", to: "" }, updatedAt: Date.now() }); n++; }
  setStatus("#grStatus", n ? `Made ${n} course grouping${n === 1 ? "" : "s"}.` : "Every course already has one.", "ok");
});
$("#grSuggest").addEventListener("click", () => runGen({ goBtn: $("#grSuggest"), statusSel: "#grStatus", work: async (signal) => {
  const titles = [...new Set(historyTitles().concat(S.assignments.map(a => a.title)).filter(Boolean))]; if (titles.length < 2) fail("You need at least two assignments before groupings make sense.");
  const out = await S.sample.json(`A nursing professor wants useful ways to group these assignments for class-wide feedback and reports (for example by type of work, by unit, by skill, or by course).
ASSIGNMENTS (title | course | subject):
${titles.map(t => { const a = S.assignments.find(x => x.title === t); return `${t} | ${a?.course || ""} | ${a?.subject || ""}`; }).join("\n")}
Suggest 2 to 5 groupings. Each needs a short plain name and at least two of the titles above, copied exactly. An assignment may appear in more than one grouping.
Reply with only a JSON array: [{"name":"","titles":[""]}]`, { signal, cache: false });
  let n = 0;
  for (const g of (Array.isArray(out) ? out : []).slice(0, 5)){ const ts = (Array.isArray(g?.titles) ? g.titles : []).filter(t => titles.includes(t)); if (!cell(g?.name) || ts.length < 2) continue; await store.put({ kind: "grouping", id: rid("g"), name: clip(cell(g.name), 200), mode: "manual", titles: ts, rule: {}, updatedAt: Date.now() }); n++; }
  if (!n) fail("No sensible groupings came back. Build one by hand.");
  return `Added ${n} suggested grouping${n === 1 ? "" : "s"}. Edit or delete any of them.`;
} }));
