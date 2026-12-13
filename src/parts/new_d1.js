
/* =====================================================================
   FACULTY - TOOLBOX MODULES
   ===================================================================== */

/* ---------- Menu and routing ---------- */
const VIEWS = ["home", "feedback", "exams", "announcements", "reports", "library", "setup"];
function showView(v){
  for (const x of VIEWS) $("#v-" + x).hidden = x !== v;
  $$(".menu a").forEach(a => { const on = a.dataset.v === v; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  S.view = v; refreshLists();
}
function route(){ const hs = location.hash.replace(/^#/, ""); showView(VIEWS.includes(hs) ? hs : (S.settings.startView || "home")); }
window.addEventListener("hashchange", route);
function go(v){ showView(v); try { if (location.hash !== "#" + v) location.hash = v; } catch {} }
$$(".menu a").forEach(a => a.addEventListener("click", (e) => { e.preventDefault(); go(a.dataset.v); }));
const TABS = {};
$$(".subtabs").forEach(bar => {
  const pre = bar.dataset.tabs; const btns = $$("button", bar);
  const pick = (name) => { btns.forEach(b => { const on = b.dataset.sub === name; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); $("#" + pre + "-" + b.dataset.sub).hidden = !on; }); refreshLists(); };
  btns.forEach(b => { b.setAttribute("role", "tab"); b.addEventListener("click", () => pick(b.dataset.sub)); });
  TABS[pre] = pick; pick(btns[0].dataset.sub);
});

const HOME = [
  ["feedback", "Courses and Assignments", "Feedback for one student or a group, for the whole class, or across a course. Rubric scores and history included."],
  ["exams", "Exam Analysis", "Upload an exam and results. Get topics, a study outline for the class or each student, and objective mapping for your records."],
  ["announcements", "Announcements", "Weekly messages built from your syllabus: what is coming, what to read for, and encouragement."],
  ["reports", "Reports and Outcomes", "Scores, rubric averages, common gaps, and coverage for your department. Word, Excel, PDF, or CSV."],
  ["library", "Library", "Courses and syllabi, textbooks and references, objectives, standards, and class rosters."],
  ["setup", "Setup and Sharing", "Saved voice setups, quotes, study guidance, export and import, backup, and clean-up."]
];
function renderHome(){
  const counts = { feedback: `${S.assignments.length} assignments · ${S.feedback.length} feedback saved`, exams: `${K("exam").length} exams`, announcements: `${K("output").filter(o => o.type === "announcement").length} saved`, reports: "", library: `${K("course").length} courses · ${K("lib").length} materials · ${K("roster").length} rosters`, setup: `${K("setup").length} saved setups` };
  $("#homeCards").replaceChildren(...menuOrder().filter(v => v !== "home" && !(S.settings.hidden || []).includes(v)).map(v => HOME.find(x => x[0] === v)).filter(Boolean).map(([v, , text]) => [v, menuLabel(v), text]).map(([v, title, text]) => h("a", { class: "card", href: "#" + v, onclick: (e) => { e.preventDefault(); go(v); } }, h("h3", null, title), h("p", null, text), counts[v] ? h("span", { class: "meta" }, counts[v]) : null)));
  const c = curCourse(); $("#homeCounts").textContent = c ? "Working in " + courseLabel(c) : "No working course chosen";
}
LISTS.push(renderHome);

/* ---------- Working course ---------- */
const byName = (a, b) => String(a.name || a.title || "").localeCompare(String(b.name || b.title || ""));
function renderCourseSel(){
  const cs = K("course").sort(byName);
  fillSelect($("#courseSel"), [["", cs.length ? "All courses" : "No courses yet"], ...cs.map(c => [c.id, courseLabel(c)])], curCourse() ? S.settings.courseId : "");
  $("#courseNames").replaceChildren(...cs.map(c => h("option", { value: c.name })));
  $("#programNames").replaceChildren(...[...new Set(cs.map(c => c.program).filter(Boolean))].map(p => h("option", { value: p })));
}
$("#courseSel").addEventListener("change", (e) => { S.settings.courseId = e.target.value; saveSettingsSoon(); refreshLists(); });
LISTS.push(renderCourseSel);

/* ---------- Library lookups shared by every module ---------- */
function libItems(types, courseId){
  if (courseId === undefined) courseId = curCourse()?.id || "";
  return K("lib").filter(x => !x.retired && (!types || types.includes(x.type)) && (x.scope !== "course" || !courseId || x.courseId === courseId)).sort((a, b) => (b.always ? 1 : 0) - (a.always ? 1 : 0) || byName(a, b));
}
const READING_TYPES = ["textbook", "reference", "other"];
function mapSources(course){
  const out = [];
  if (course?.objectives?.trim()) out.push({ id: "co-obj:" + course.id, title: "Course objectives: " + course.name, text: course.objectives, always: true });
  if (course?.weeks?.length) out.push({ id: "co-weeks:" + course.id, title: "Weekly outline: " + course.name, text: course.weeks.map(w => `Week ${w.n}: ${w.topic}`).join("\n"), always: false });
  if (course?.competencies?.trim()) out.push({ id: "co-comp:" + course.id, title: "Clinical competencies: " + course.name, text: course.competencies, always: true });
  return out.concat(libItems(["objectives", "framework"], course?.id || "").filter(x => (x.text || "").trim()).map(x => ({ ...x, title: x.title + (x.version ? " (" + x.version + ")" : "") })));
}
function renderChecklist(box, items){
  const prev = box._touched ? new Set($$("input:checked", box).map(i => i.value)) : null;
  box._items = items;
  box.replaceChildren(...items.map(x => h("label", { class: "ck" }, h("input", { type: "checkbox", value: x.id, checked: prev ? prev.has(x.id) : !!x.always, onchange: () => { box._touched = true; } }), x.title + (x.always ? " · always used" : ""))));
}
const checkedItems = (box) => { const ids = new Set($$("input:checked", box).map(i => i.value)); return (box._items || []).filter(x => ids.has(x.id)); };
function libBlock(items, tag, budget){
  if (!items.length) return "(none provided)";
  const per = Math.max(1500, Math.floor((budget || 36000) / items.length));
  return items.map((x, i) => `[${tag}${i + 1}] ${x.title}${x.detail ? " (" + x.detail + ")" : ""}${x.text && x.text.trim() ? "\nContents:\n" + clip(x.text.trim(), per) : "\n(no contents saved; cite by title only)"}`).join("\n\n");
}

/* ---------- Voice pieces shared by every message ---------- */
const TONE_MSG = { warm: "warm and encouraging", professional: "collegial and professional", direct: "plain and direct, kind but with no padding", challenge: "encouraging but demanding; you expect more because you know they can do it" };
function levelKey(course, override){ const k = override || course?.level || (S.settings.level !== "auto" ? S.settings.level : ""); return LEVELS[k] ? k : ""; }
const levelLine = (k) => k ? `Education level: ${LEVELS[k]}. Pitch the depth, vocabulary, and expectations to that level.` : "Education level: not set. Infer it from the material.";
const strategiesText = () => (S.settings.strategies || DEFAULT_STRATEGIES).trim();
const aiText = (k) => (S.settings.aiStudy || AI_STUDY[k || "master"]).trim();
function quoteList(){ const d = byId("quotes"); return (d && Array.isArray(d.items) ? d.items : DEFAULT_QUOTES).filter(q => q && String(q.t || "").trim()); }
function quoteRule(on){
  if (!on) return "";
  const st = S.settings; const list = quoteList(); const free = st.quoteClaude; const style = st.quoteStyle || "list";
  const fmtRule = 'Put the quote in quotation marks on its own line just before the sign-off, and its attribution on the next line.';
  const own = `one original motivational line in the professor's own voice, written fresh for this message and tied to what it is about. Put it in quotation marks on its own line just before the sign-off. These are the professor's own words, so give no attribution and never present it as someone else's quote.${(st.closingLine || "").trim() ? " For the spirit and rhythm, here is a line the professor wrote (do not repeat it): " + st.closingLine.trim() : ""}`;
  if (style === "own") return "Close with " + own;
  const fromList = !list.length ? "" : `one motivational quote chosen from the professor's list below as the best fit for this message. Copy the quote and its attribution exactly. ${fmtRule}\n` + list.map((q, i) => `    ${i + 1}. "${String(q.t).trim()}" | ${String(q.a || "Unknown").trim()}`).join("\n");
  if (style === "either") return fromList ? "Close with EITHER " + own + "\n  OR " + fromList + "\n  Choose whichever fits this message better." : "Close with " + own;
  if (!fromList) return free ? `Add one short motivational quote that fits this message, only if you are certain of its exact wording and who said it. If you are not certain, leave the quote out. ${fmtRule}` : "";
  return "Add " + fromList + "\n  " + (free ? "If none fits, you may use a different short quote only if you are certain of its exact wording and who said it; otherwise leave the quote out." : "Use only this list. If none fits, leave the quote out.");
}
const punctRule = () => S.settings.expressive ? "or em dashes" : "em dashes, or more than one exclamation point";
function humanRules(forStudentWork){
  const st = S.settings; const out = [];
  if (st.expressive) out.push("The professor's natural emphasis is welcome: a few key words in CAPITALS and an occasional double exclamation point (!!) where the energy is real. Two or three times at most.");
  if (st.creative) out.push("Be creative and human. You may bring in a brief clinical example, an analogy, a short story-like moment, or well-established background (including how the field's thinking has changed) to make the point land. Never invent statistics, citations, sources, or precise dates you are not sure of" + (forStudentWork ? ", and never attribute to the student something they did not write." : "."));
  if (st.styleAll && (st.msgSample || "").trim()) out.push("Here is a message the professor wrote. Match its energy, directness, and way of pushing students toward the why. Do not copy its content, topic, or headings:\n<<<\n" + clip(st.msgSample.trim(), 2500) + "\n>>>");
  return out;
}
function msgRules(o){
  const st = S.settings; const sig = st.signature; const extra = [];
  if (st.challenge === "gentle") extra.push("Keep the push light. Frame next steps as an invitation.");
  if (st.challenge === "high") extra.push("Hold a high bar and say plainly that you expect more depth.");
  if (o.noNames) extra.push("Do not name or single out any student.");
  if (st.closing === "invite") extra.push("Before the sign-off, invite them in one sentence to reach out with questions.");
  const q = quoteRule(o.quote); if (q) extra.push(q);
  extra.push(...humanRules(false));
  if (st.standing.trim()) extra.push("The professor's standing instructions, which you must follow: " + st.standing.trim());
  return `VOICE RULES (these matter most)
- Write as the professor, in the first person, to ${o.to || "the class"}. Tone: ${TONE_MSG[st.tone] || TONE_MSG.warm}.
- Sound like a person who wrote this by hand: plain words, natural rhythm, short and long sentences mixed.
- Plain text only. No markdown, asterisks, or bold. Short paragraphs. ${o.lists ? 'Where the content really is a list (topics, steps, readings), use simple lines that start with "- ".' : "No bullet lists."}
- Never use: ${avoidList().map(x => `"${x}"`).join(", ")}, ${punctRule()}.
- Do not mention AI-written feedback, point values, or rubric scores.
- ${st.creative ? "Do not invent readings, chapters, page numbers, sources, or course dates. Course facts come only from what is given here." : "Do not invent facts, dates, readings, chapters, page numbers, or sources. Use only what is given here."}${extra.map(x => "\n- " + x).join("")}
${sig ? `- End with "${sig}" on its own line.` : "- Do not add a sign-off."}
${voiceBlock()}`;
}

/* ---------- Running a Claude job with a Stop button ---------- */
async function runGen({ goBtn, stopBtn, statusSel, work, doneMsg }){
  if (S.busy) return;
  if (!S.sample){ setStatus(statusSel, ERR.no_claude, "err"); return; }
  S.busy = true; const ctl = new AbortController(); S.ctl = ctl;
  goBtn.disabled = true; if (stopBtn){ stopBtn.hidden = false; stopBtn.onclick = () => ctl.abort(); }
  setStatus(statusSel, "Working…");
  try { const msg = await work(ctl.signal); setStatus(statusSel, msg || doneMsg || "Done.", "ok"); }
  catch (e){
    if (e?.code === "cancelled") setStatus(statusSel, "Stopped.");
    else { if (e && !e.code && !e.userMsg) console.error(e); setStatus(statusSel, e?.userMsg || errText(e), "err"); }
    if (e?.code === "not_granted" || e?.code === "sampling_disabled") $("#noClaude").hidden = false;
  } finally { S.busy = false; goBtn.disabled = false; if (stopBtn) stopBtn.hidden = true; }
}
const fail = (userMsg) => { throw { userMsg }; };

/* ---------- Message box used for class feedback, announcements, outlines ---------- */
async function revise(instr, ta, status, row){
  if (!S.sample){ status.textContent = ERR.no_claude; status.className = "status err"; return; }
  const original = ta.value; if (!original.trim()) return;
  const btns = $$("button", row); btns.forEach(b => b.disabled = true);
  status.textContent = "Revising…"; status.className = "status";
  try {
    const { text } = await S.sample(`Revise this message a professor wrote to students. ${instr}
Keep the same facts, any quote and attribution lines, and the sign-off line exactly as they are. Write in the professor's first-person voice. Plain text only, no markdown, no em dashes, no generic praise.
Never use: ${avoidList().map(x => `"${x}"`).join(", ")}.
${voiceBlock()}
Reply with only the revised message.

MESSAGE:
${original}`, { cache: false, onText: ({ text }) => { ta.value = text; } });
    ta.value = text.trim(); ta.dispatchEvent(new Event("input"));
    status.textContent = "Revised. The earlier version was replaced."; status.className = "status ok";
  } catch (e){ ta.value = original; status.textContent = errText(e); status.className = "status err"; }
  finally { btns.forEach(b => b.disabled = false); }
}
function makeComposer(box, cfg){
  const st = { id: null, createdAt: null, meta: {} };
  const ta = h("textarea", { class: "letter", rows: 14, placeholder: cfg.placeholder || "Your message appears here. Edit it freely before you copy or save it.", "aria-label": cfg.label || "Message" });
  const count = h("span", { class: "meta" }); const status = h("span", { class: "status" });
  const title = h("input", { type: "text", placeholder: "Title for your records", autocomplete: "off", "aria-label": "Title" });
  const upd = () => { const n = words(ta.value); count.textContent = n ? n + " words" : ""; };
  ta.addEventListener("input", upd);
  const adj = h("div", { class: "row" }, h("span", { class: "label" }, "Adjust"));
  [["Shorter", "Make it about 30% shorter. Keep the most useful specifics."],
   ["Warmer", "Make it warmer and more encouraging without adding generic praise."],
   ["More direct", "Make it more direct and concise. Keep it kind."],
   ["More challenge", "Push harder. Ask them to explain what their work means and why it matters, and make it clear you expect more."],
   ["Simpler words", "Use simpler, plainer words and shorter sentences."],
   ["Another angle", "Rewrite it with a clearly different opening and a different structure, keeping the same points."]]
    .forEach(([lab, instr]) => adj.append(h("button", { class: "btn", type: "button", onclick: () => revise(instr, ta, status, adj) }, lab)));
  const copyB = h("button", { class: "btn primary", type: "button" }, "Copy"); copyB.addEventListener("click", () => copyText(ta.value, copyB, ta));
  async function save(quiet){
    if (!ta.value.trim()){ status.textContent = "Nothing to save yet."; status.className = "status err"; return null; }
    const c = curCourse(); const now = Date.now(); const id = st.id || rid("o");
    const doc = { kind: "output", id, type: st.meta.type || cfg.type, title: (title.value.trim() || "Untitled").slice(0, 200), text: ta.value.slice(0, 40000), courseId: st.meta.courseId ?? (c?.id || ""), course: st.meta.course ?? (c?.name || ""), student: st.meta.student || "", meta: st.meta.extra || null, createdAt: st.createdAt || now, updatedAt: now };
    try { await store.put(doc); st.id = id; st.createdAt = doc.createdAt; if (!quiet){ status.textContent = "Saved."; status.className = "status ok"; } return doc; }
    catch (e){ status.textContent = e?.code === "quota_exceeded" ? "Storage is full. Delete old items and save again." : "Couldn't save. Try again."; status.className = "status err"; return null; }
  }
  const saveB = h("button", { class: "btn", type: "button", onclick: () => save(false) }, "Save");
  const wordB = h("button", { class: "btn", type: "button", onclick: () => downloadDoc("word", { title: title.value.trim() || "Message", blocks: textBlocks(ta.value) }, null, title.value.trim() || "Message", status) }, "Download Word");
  box.replaceChildren(h("div", { class: "msgbox" },
    h("div", { class: "field" }, title),
    h("div", { class: "field" }, h("div", { class: "row split" }, h("span", { class: "label" }, cfg.label || "Message"), count), ta),
    adj, h("div", { class: "row split" }, status, h("div", { class: "row" }, wordB, saveB, copyB))));
  return {
    ta, status, save,
    show(text, ttl, meta){ st.id = null; st.createdAt = null; st.meta = meta || {}; title.value = ttl || ""; ta.value = text; upd(); },
    stream(text){ ta.value = text; upd(); },
    open(doc){ st.id = doc.id; st.createdAt = doc.createdAt; st.meta = { type: doc.type, student: doc.student, courseId: doc.courseId, course: doc.course, extra: doc.meta || null }; title.value = doc.title || ""; ta.value = doc.text || ""; upd(); status.textContent = "Opened a saved message."; status.className = "status"; ta.scrollIntoView({ block: "nearest" }); }
  };
}
const courseMatch = (o) => { const c = curCourse(); return !c || !o.courseId || o.courseId === c.id; };
function renderOutputs(ul, countEl, dlBox, types, composer){
  const list = K("output").filter(o => types.includes(o.type) && courseMatch(o)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  ul.replaceChildren(...list.map(o => {
    const del = arm(h("button", { class: "btn link danger", type: "button" }, "Delete"), () => store.remove(o.id).catch(() => {}), "Confirm");
    const cp = h("button", { class: "btn", type: "button" }, "Copy"); cp.addEventListener("click", () => copyText(o.text || "", cp, null));
    return h("li", null,
      h("div", { style: "min-width:0" }, h("div", { class: "who" }, o.title || "Untitled"), h("div", { class: "meta" }, [fmtDate(o.createdAt), o.course, o.student, o.meta?.tone, o.meta?.quoteTheme ? "quote: " + o.meta.quoteTheme : ""].filter(Boolean).join(" · ")), h("div", { class: "pre" }, clip(String(o.text || "").replace(/\s+/g, " "), 160))),
      h("div", { class: "row" }, h("button", { class: "btn", type: "button", onclick: () => composer.open(o) }, "Open"), cp, del));
  }));
  if (!list.length) ul.append(h("li", null, h("p", { class: "empty" }, "Nothing saved here yet. Messages you save show up in this list.")));
  countEl.textContent = list.length ? list.length + " saved" : "";
  if (!dlBox._built){
    dlBox._built = true; const stt = h("span", { class: "status" });
    dlBox.append(h("div", { class: "sec" }, h("span", { class: "label" }, "Download everything listed above"), h("div", { class: "row" },
      h("button", { class: "btn", type: "button", onclick: () => downloadDoc("word", outputsModel(dlBox._list), null, "Saved messages", stt) }, "Word"),
      h("button", { class: "btn", type: "button", onclick: () => downloadDoc("excel", null, [{ name: "Messages", aoa: [["Date", "Title", "Course", "Student", "Text"], ...dlBox._list.map(o => [isoDate(o.createdAt || Date.now()), o.title, o.course || "", o.student || "", o.text])] }], "Saved messages", stt) }, "Excel")), stt));
  }
  dlBox._list = list; dlBox.hidden = !list.length;
}
function textBlocks(text){ return String(text || "").split(/\n/).map(x => x.trim()).filter(Boolean).map(p => ({ p })); }
function outputsModel(list){
  const blocks = [];
  list.forEach((o, i) => { blocks.push({ h: o.title || "Untitled", pageBreak: i > 0 }); blocks.push({ p: [fmtDate(o.createdAt), o.course, o.student].filter(Boolean).join(" · "), muted: true }); blocks.push(...textBlocks(o.text)); });
  return { title: "Saved messages", subtitle: `${list.length} item${list.length === 1 ? "" : "s"} · exported ${fmtDate(Date.now())}`, blocks };
}

/* ---------- Rosters: lookups used on the feedback page ---------- */
const rosterFor = (courseId) => courseId ? byId("roster-" + courseId) : null;
const curRoster = () => rosterFor(curCourse()?.id);
const showName = (s) => (s.pref || s.first || "").trim();
function findStudent(name){
  const r = curRoster(); const n = norm(name); if (!r || !n) return null;
  return r.students.find(s => norm(showName(s)) === n || norm(s.first) === n || norm(s.first + " " + s.last) === n || norm(showName(s) + " " + s.last) === n || norm(showName(s) + " " + String(s.last || "").slice(0, 1)) === n) || null;
}
function rosterNote(s){
  const parts = Object.entries(s.extra || {}).filter(([, v]) => String(v).trim()).map(([k, v]) => `${k}: ${v}`);
  return clip(parts.join("; "), 400);
}
function rosterMatch(fileName){
  const r = curRoster(); if (!r) return "";
  const fn = String(fileName || "").toLowerCase().replace(/[^a-z]/g, "");
  const letters = (x) => String(x || "").toLowerCase().replace(/[^a-z]/g, "");
  const hits = r.students.filter(s => { const f = letters(s.first), l = letters(s.last); return f.length > 1 && l.length > 1 && fn.includes(f) && fn.includes(l); });
  return hits.length === 1 ? showName(hits[0]) : "";
}
function renderRosterBits(){
  const r = curRoster(); const list = r ? r.students : [];
  const firsts = list.map(showName); const dupe = (n) => firsts.filter(x => norm(x) === norm(n)).length > 1;
  $("#rosterNames").replaceChildren(...list.map(s => h("option", { value: dupe(showName(s)) ? showName(s) + " " + String(s.last || "").slice(0, 1) : showName(s) })));
  const groups = [...new Set(list.map(s => s.group).filter(Boolean))].sort();
  fillSelect($("#gPick"), [["", groups.length ? "Fill from a roster team…" : "No teams in the roster"], ...groups.map(g => [g, g])], "");
  $("#gPick").disabled = !groups.length;
}
LISTS.push(renderRosterBits);
LISTS.push(() => { fillSelect($("#gKind"), [["", "Strength and next step (standard)"], ...kindOptions("class").filter(k => k[0] !== "custom")]); fillSelect($("#gType"), [["", "Any type of work"], ...WORK_TYPES.map(t => [t, t])]); });
function whoMode(){
  const g = $("#whoGroup").checked;
  $("#gWrap").hidden = !g; $("#sNameLabel").textContent = g ? "Group or team name" : "Student first name";
}
$("#whoOne").addEventListener("change", whoMode); $("#whoGroup").addEventListener("change", whoMode);
$("#gPick").addEventListener("change", (e) => {
  const g = e.target.value; const r = curRoster(); if (!g || !r) return;
  $("#gMembers").value = r.students.filter(s => s.group === g).map(showName).join(", ");
  if (!$("#sName").value.trim()) $("#sName").value = g;
});
function deskCtx(student){
  if ($("#whoGroup").checked) return { group: true, members: $("#gMembers").value.trim(), kind: $("#gKind").value, type: $("#gType").value, teamwork: $("#gTeamwork").checked };
  const s = findStudent(student);
  return { group: false, rosterNote: s ? rosterNote(s) : "" };
}
function whoBlock(student, ctx){
  if (ctx.group) return `=== GROUP SUBMISSION ===\nGroup name: ${student || "(not given)"}\nMembers: ${ctx.members || "(not listed)"}\nThis is one piece of work submitted by the whole group.`;
  return `=== STUDENT ===\nFirst name: ${student || "(not given)"}${ctx.rosterNote ? "\nFrom the professor's roster (background only; use it only where it helps the feedback fit this student, and never recite it): " + ctx.rosterNote : ""}`;
}
function extraRules(ctx){
  const st = S.settings; const out = [];
  if (ctx.group) out.push('This is group work. Address the group as a team ("your team", "your group", "you all"). Do not single out or name individual members.');
  if (ctx.group && ctx.type) out.push("Type of work: " + ctx.type + ". Fit the feedback to how this kind of work is done and graded.");
  if (ctx.group && ctx.kind) out.push("Shape this feedback as follows, in place of the usual strength-then-next-step pattern, while keeping every other voice rule (where it calls for a list, write short sentences instead): " + kindInstr("class", ctx.kind));
  if (ctx.group && ctx.teamwork) out.push("Add one or two sentences on how well the parts of the work fit together as a team product, judged only from the submission.");
  if (st.challenge === "gentle") out.push("Keep the push light. Frame the next step as an invitation, not a correction.");
  if (st.challenge === "high") out.push("Hold a high bar. Say plainly that you expect more depth next time and name exactly where.");
  if (st.question && st.noReply) out.push("Right after the question, add one short sentence in natural words saying the question is only there to help them think and they do not need to reply.");
  if (st.closing === "invite") out.push("Before the sign-off, add one short sentence inviting them to reach out if they want to talk it through.");
  if (st.closing === "encourage") out.push("Close with one sincere, specific sentence of encouragement before the sign-off. No generic praise.");
  const q = quoteRule(st.quote); if (q) out.push(q);
  out.push(...humanRules(true));
  if (st.standing.trim()) out.push("The professor's standing instructions, which you must follow: " + st.standing.trim());
  return out.map(x => "\n- " + x).join("");
}

/* ---------- Saved setups on the feedback page ---------- */
function renderSetupSel(){
  const list = K("setup").sort(byName);
  fillSelect($("#setupSel"), [["", list.length ? "Current settings" : "No saved setups yet"], ...list.map(s => [s.id, s.name])], byId(S.settings.setupId) ? S.settings.setupId : "");
}
function applySetup(id){
  const s = byId(id); if (!s) return;
  S.settings = cleanSettings({ ...S.settings, ...s.voice, v: 3, setupId: id }); applySettings(); saveSettingsSoon(); refreshLists();
}
$("#setupSel").addEventListener("change", (e) => { if (e.target.value) applySetup(e.target.value); else { S.settings.setupId = ""; saveSettingsSoon(); } });
$("#setupManage").addEventListener("click", () => go("setup"));
$("#deskBackup").addEventListener("click", () => go("setup"));
LISTS.push(renderSetupSel);

/* ---------- Scopes: one assignment, a grouping, or a course ---------- */
function historyTitles(){ return [...new Set(S.feedback.map(r => r.assignmentTitle).filter(Boolean))].sort(); }
function inCourse(r, c){ if (!c) return true; if (r.courseId) return r.courseId === c.id; const rc = norm(r.course); return !!rc && (rc === norm(c.name) || (!!c.code && rc.includes(norm(c.code))) || norm(c.name).includes(rc)); }
function fillScope(scopeSel, pickSel, lab){
  const t = scopeSel.value;
  if (t === "assignment"){
    lab.textContent = "Assignment"; const ts = historyTitles();
    fillSelect(pickSel, ts.length ? ts.map(x => [x, `${x} (${S.feedback.filter(r => r.assignmentTitle === x).length})`]) : [["", "No feedback saved yet"]]);
  } else if (t === "grouping"){
    lab.textContent = "Grouping"; const gs = K("grouping").sort(byName);
    fillSelect(pickSel, gs.length ? gs.map(g => [g.id, g.name]) : [["", "No groupings yet (see Assignment groupings)"]]);
  } else if (t === "program"){
    lab.textContent = "Program"; const ps = [...new Set(K("course").map(c => c.program).filter(Boolean))].sort();
    fillSelect(pickSel, [["", "All courses"], ...ps.map(p => [p, p])]);
  } else {
    lab.textContent = "Course"; const cs = K("course").sort(byName);
    const opts = [["", "Everything in my history"], ...cs.map(c => [c.id, courseLabel(c)])];
    fillSelect(pickSel, opts, pickSel._scope === "course" && opts.some(o => o[0] === pickSel.value) ? pickSel.value : (curCourse()?.id || ""));
  }
  pickSel._scope = t;
}
function scopeRecs(type, value){
  if (type === "program"){ const cs = programCourses(value); return S.feedback.filter(r => cs.some(c => inCourse(r, c))); }
  if (type === "assignment") return S.feedback.filter(r => r.assignmentTitle === value);
  if (type === "grouping") return groupRecs(byId(value));
  const c = byId(value); return S.feedback.filter(r => inCourse(r, c));
}
function scopeLabel(type, value){
  if (type === "program") return value ? value + " program" : "All courses";
  if (type === "assignment") return value || "No assignment";
  if (type === "grouping") return byId(value)?.name || "No grouping";
  const c = byId(value); return c ? courseLabel(c) : "All courses";
}
function computeStats(recs){
  const rows = recs.map(r => ({ r, t: totals(r) }));
  const scored = rows.filter(x => x.t.has && x.t.scoredAny && x.t.max > 0);
  const pcts = scored.map(x => x.t.final / x.t.max * 100);
  const buckets = [["90 to 100%", 0], ["80 to 89%", 0], ["70 to 79%", 0], ["Below 70%", 0]];
  for (const p of pcts) buckets[p >= 89.5 ? 0 : p >= 79.5 ? 1 : p >= 69.5 ? 2 : 3][1]++;
  const crit = new Map();
  for (const r of recs) for (const x of (r.rubric_scores || [])){
    if (x.score == null || x.score === "" || !Number(x.max)) continue;
    const k = norm(x.criterion); const c = crit.get(k) || { name: x.criterion, sum: 0, n: 0 };
    c.sum += Number(x.score) / Number(x.max) * 100; c.n++; crit.set(k, c);
  }
  const reqs = new Map();
  for (const r of recs) for (const q of (r.requirements || [])){
    const k = norm(q.item); const c = reqs.get(k) || { name: q.item, met: 0, partial: 0, missing: 0 };
    if (c[q.status] != null) c[q.status]++; reqs.set(k, c);
  }
  const minShare = Math.max(2, Math.ceil(recs.length * 0.2));
  const byTitle = new Map();
  for (const x of rows){ const k = x.r.assignmentTitle || "Untitled"; const c = byTitle.get(k) || { title: k, n: 0, pcts: [] }; c.n++; if (x.t.has && x.t.scoredAny && x.t.max > 0) c.pcts.push(x.t.final / x.t.max * 100); byTitle.set(k, c); }
  return {
    n: recs.length, students: new Set(recs.filter(r => !r.group).map(r => norm(r.student)).filter(Boolean)).size, nScored: scored.length,
    mean: mean(pcts), median: median(pcts), min: pcts.length ? Math.min(...pcts) : null, max: pcts.length ? Math.max(...pcts) : null, buckets,
    criteria: [...crit.values()].map(c => ({ name: c.name, avg: c.sum / c.n, n: c.n })).sort((a, b) => a.avg - b.avg),
    reqs: [...reqs.values()].filter(c => c.met + c.partial + c.missing >= minShare).sort((a, b) => (b.partial + b.missing) - (a.partial + a.missing)).slice(0, 15),
    byTitle: [...byTitle.values()].map(c => ({ title: c.title, n: c.n, mean: mean(c.pcts) })).sort((a, b) => a.title.localeCompare(b.title)),
    late: recs.filter(r => Number(r.daysLate) > 0).length, posted: recs.filter(r => r.posted).length,
    review: rows.filter(x => x.t.has && x.t.pending.length).length,
    flagPlag: recs.filter(r => r.integrity?.plagiarism && r.integrity.plagiarism.level !== "low").length,
    flagAI: recs.filter(r => r.integrity?.ai && r.integrity.ai.level !== "low").length,
    screened: recs.filter(r => r.integrity?.plagiarism || r.integrity?.ai).length
  };
}
function statsView(st){
  if (!st.n) return h("p", { class: "empty" }, "No saved feedback matches this choice yet. Write feedback on the first tab and it will be counted here.");
  const wrap = h("div", { style: "display:grid;gap:14px" });
  wrap.append(h("div", { class: "tiles" },
    h("div", { class: "tile" }, h("b", null, String(st.n)), h("span", null, "papers with feedback")),
    h("div", { class: "tile" }, h("b", null, pctFmt(st.mean)), h("span", null, st.nScored ? `average score (${st.nScored} scored)` : "no scores yet")),
    h("div", { class: "tile" }, h("b", null, st.min == null ? "–" : `${Math.round(st.min)} to ${Math.round(st.max)}%`), h("span", null, "range")),
    h("div", { class: "tile" }, h("b", null, String(st.late)), h("span", null, "late"))));
  if (st.nScored) wrap.append(h("div", { class: "tablewrap" }, table(["Score range", "Papers", ""], st.buckets.map(([lab, n]) => [lab, String(n), barCell(n / st.nScored * 100)]), [1])));
  if (st.criteria.length) wrap.append(h("div", { class: "tablewrap" }, table(["Rubric criterion (lowest first)", "Average", ""], st.criteria.map(c => [c.name, pctFmt(c.avg), barCell(c.avg)]), [1])));
  if (st.reqs.length) wrap.append(h("div", { class: "tablewrap" }, table(["Required part", "Met", "Partly", "Missing"], st.reqs.map(c => [c.name, String(c.met), String(c.partial), String(c.missing)]), [1, 2, 3])));
  return wrap;
}

