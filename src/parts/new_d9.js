
/* ---------- Message builder: pick lists, remembered per course and per student ---------- */
const MB_LISTS = {
  mbAud: [["class", "The whole class"], ["student", "One student"], ["team", "One team or group"]],
  mbChan: [["email", "Email", "an email. Start with a line 'Subject: ...' and a blank line"], ["announcement", "Course announcement", "a course announcement. Start with a line 'Subject: ...' and a blank line"], ["discussion", "Discussion board posting", "a posting that opens or frames a discussion board thread"], ["reply", "Reply in a discussion", "a reply inside a discussion thread, conversational and brief"], ["comment", "Comment on a submission", "a comment attached to graded work"], ["inbox", "Course message (inbox)", "a short direct message in the course inbox"], ["video", "Script for a short video", "a script to be read aloud in a short video, in spoken style"], ["handout", "Handout or posted page", "a posted page or handout students will refer back to"]],
  mbPurpose: [["directions", "Directions", "Give clear directions: what to do, in what order, by when, and what good work looks like."], ["feedback", "Feedback", "Give feedback: what is working, what is not yet, and why it matters."], ["improvement", "Improvement plan", "Lay out how to improve: the specific gaps and concrete steps to close each one."], ["reminder", "Reminder", "Remind them of what is due or expected, briefly and without nagging."], ["encouragement", "Encouragement", "Encourage them honestly, naming real effort and the growth you expect."], ["clarification", "Clarification", "Clear up a point of confusion plainly."], ["recognition", "Recognition", "Recognize specific strong work or growth and say why it matters."], ["checkin", "Check-in", "Check in on how they are doing and make it easy to respond."], ["expectations", "Setting expectations", "Set or reset expectations clearly and kindly."], ["resources", "Sharing resources", "Point to resources and say how to use each one."], ["welcome", "Welcome", "Welcome them and orient them to what comes next."], ["wrap", "Wrap-up", "Close out a unit or course: what was accomplished and what to carry forward."], ["custom", "Custom (use my notes)", "Follow the professor's notes for what this message should do."]],
  mbTheme: [["", "No particular theme"], ["The why: what findings mean and why they matter"], ["Clinical judgment"], ["Safe prescribing"], ["Patient-centered care"], ["Professionalism and accountability"], ["Evidence and sources"], ["Writing and APA"], ["Time management and planning"], ["Persistence and growth"], ["Curiosity and lifelong learning"], ["Self-care and balance"], ["Academic integrity"], ["Exam preparation"], ["Teamwork and communication"], ["Ethics and advocacy"], ["Becoming a PMHNP"], ["custom", "My own theme (type it)"]],
  mbTone: [["warm", "Warm"], ["direct", "Direct"], ["professional", "Professional"], ["challenge", "Challenging"], ["encouraging", "Encouraging"], ["firm", "Firm but kind"], ["celebratory", "Celebratory"], ["calm", "Calm and steadying"]],
  mbGrowth: [["", "No growth element"], ["step", "One clear next step"], ["steps", "Two or three next steps"], ["challenge", "A challenge to go deeper"], ["question", "A reflection question (no reply needed)"], ["goal", "A goal to set for themselves"]],
  mbLen: [["veryshort", "Very short (2 to 3 sentences)"], ["short", "Short (about 80 words)"], ["medium", "Medium (about 180 words)"], ["long", "Long (about 350 words)"]],
  mbFormat: [["paragraphs", "Flowing paragraphs"], ["headed", "Sections with headings in CAPITALS"], ["scannable", "Short and scannable"], ["steps", "Numbered steps"]],
  mbQuote: [["none", "No quote"], ["list", "From my quote list"], ["own", "An original line in my voice"], ["either", "Either, whichever fits"]],
  mbQTheme: [["same", "Same as the message theme"], ["Perseverance"], ["Compassion and caring"], ["Excellence"], ["Curiosity and learning"], ["Accountability"], ["Courage"], ["Service to patients"], ["Humility"], ["Leadership"], ["Hope"]]
};
const MB_IDS = ["mbAud", "mbChan", "mbPurpose", "mbTheme", "mbTone", "mbGrowth", "mbLen", "mbFormat", "mbQuote", "mbQTheme"];
for (const id of MB_IDS) fillSelect($("#" + id), MB_LISTS[id].map(x => [x[0], x[1] || x[0]]));
$("#mbTone").value = "warm"; $("#mbLen").value = "medium"; $("#mbGrowth").value = "step";
const MB = { out: makeComposer($("#mbOut"), { type: "built", label: "Your message" }), key: null };
const mbLabel = (id, v) => { const x = MB_LISTS[id].find(y => y[0] === v); return x ? (x[1] || x[0]) : v; };
function mbGet(){ const o = {}; for (const id of MB_IDS) o[id] = $("#" + id).value; o.themeText = $("#mbThemeText").value.trim(); o.words = $("#mbWords").value; o.assign = $("#mbAssign").value; o.week = $("#mbWeek").value; return o; }
function mbSet(o){ for (const id of MB_IDS) if (o[id] != null && [...$("#" + id).options].some(x => x.value === o[id])) $("#" + id).value = o[id]; $("#mbThemeText").value = o.themeText || ""; $("#mbWords").value = o.words || ""; mbShow(); }
function mbShow(){ const a = $("#mbAud").value; $("#mbStudentWrap").hidden = a === "class"; $("#mbStudentLab").textContent = a === "team" ? "Team name" : "Student first name"; $("#mbThemeText").hidden = $("#mbTheme").value !== "custom"; $("#mbQThemeWrap").hidden = $("#mbQuote").value === "none"; }
const mbWho = () => $("#mbAud").value === "class" ? "" : $("#mbStudent").value.trim();
const memId = (cid, who) => "mem-" + (cid || "all") + (who ? "-" + norm(who).replace(/[^a-z0-9]+/g, "-").slice(0, 40) : "");
function mbRecall(force){
  const cid = curCourse()?.id || ""; const who = mbWho(); const key = cid + "|" + who; if (!force && key === MB.key) return; MB.key = key;
  const m = (who && byId(memId(cid, who))) || byId(memId(cid, "")); const note = $("#mbMem");
  if (m?.choices){ const keepAud = $("#mbAud").value; mbSet({ ...m.choices, mbAud: keepAud }); note.textContent = `Using what you chose last time for ${m.student ? m.student : (curCourse() ? courseLabel(curCourse()) : "all courses")} (${fmtDate(m.updatedAt)}).`; $("#mbForget").hidden = false; }
  else { note.textContent = "Nothing remembered here yet. Your choices are saved the first time you write."; $("#mbForget").hidden = true; }
}
function renderMB(){
  if ($("#v-feedback").hidden || $("#fb-build").hidden) return;
  const c = curCourse();
  fillSelect($("#mbAssign"), [["", "No specific assignment"], ...[...new Set(S.assignments.filter(a => !c || !a.course || inCourse({ course: a.course }, c)).map(a => a.title).filter(Boolean))].sort().map(t => [t, t])]);
  fillSelect($("#mbWeek"), [["", "No specific week"], ...((c?.weeks) || []).map((w, i) => [String(i), `Week ${w.n}${w.topic ? ": " + clip(w.topic, 50) : ""}`])]);
  const ps = K("mpreset").sort(byName); fillSelect($("#mbPreset"), [["", ps.length ? "Choose a saved preset…" : "No saved presets yet"], ...ps.map(p => [p.id, p.name])], "");
  mbShow(); mbRecall(false);
  renderOutputs($("#mbSaved"), $("#mbSavedCount"), $("#mbSavedDl"), ["built"], MB.out);
}
LISTS.push(renderMB);
MB_IDS.concat(["mbStudent"]).forEach(id => $("#" + id).addEventListener("change", () => { mbShow(); if (id === "mbAud" || id === "mbStudent") mbRecall(false); }));
$("#mbForget").addEventListener("click", async () => { const cid = curCourse()?.id || ""; const who = mbWho(); try { const id = who && byId(memId(cid, who)) ? memId(cid, who) : memId(cid, ""); if (byId(id)) await store.remove(id); MB.key = null; mbRecall(true); } catch {} });
$("#mbPreset").addEventListener("change", (e) => { const p = byId(e.target.value); if (p){ mbSet(p.choices || {}); $("#mbMem").textContent = `Preset "${p.name}" applied.`; $("#mbPresetDel").hidden = false; MB.preset = p.id; } });
$("#mbPresetSave").addEventListener("click", async () => {
  const name = $("#mbPresetName").value.trim(); if (!name){ setStatus("#mbStatus", "Name the preset first.", "err"); $("#mbPresetName").focus(); return; }
  try { await store.put({ kind: "mpreset", id: rid("p"), name: name.slice(0, 80), choices: mbGet(), updatedAt: Date.now() }); $("#mbPresetName").value = ""; setStatus("#mbStatus", `Preset "${name}" saved.`, "ok"); } catch { setStatus("#mbStatus", "Couldn't save the preset.", "err"); }
});
arm($("#mbPresetDel"), async () => { if (!MB.preset) return; try { await store.remove(MB.preset); MB.preset = null; $("#mbPresetDel").hidden = true; setStatus("#mbStatus", "Preset deleted.", "ok"); } catch {} }, "Confirm");
const MB_LEN = { veryshort: "two to three sentences", short: "about 80 words", medium: "about 180 words", long: "about 350 words" };
const MB_TONE = { warm: "warm and personal", direct: "plain and direct, kind but with no padding", professional: "collegial and professional", challenge: "encouraging but demanding", encouraging: "upbeat and encouraging without empty praise", firm: "firm and clear, and still kind", celebratory: "glad and celebratory, specific about what is being celebrated", calm: "calm, steady, and reassuring" };
$("#mbGo").addEventListener("click", () => runGen({ goBtn: $("#mbGo"), stopBtn: $("#mbStop"), statusSel: "#mbStatus", work: async (signal) => {
  const o = mbGet(); const c = curCourse(); const lk = levelKey(c); const who = mbWho(); const notes = $("#mbNotes").value.trim();
  if (o.mbAud !== "class" && !who) fail(o.mbAud === "team" ? "Type the team name." : "Type the student's first name.");
  if (o.mbPurpose === "custom" && !notes) fail("For a custom purpose, say what you want in the notes box.");
  const theme = o.mbTheme === "custom" ? o.themeText : o.mbTheme; const chan = MB_LISTS.mbChan.find(x => x[0] === o.mbChan); const purpose = MB_LISTS.mbPurpose.find(x => x[0] === o.mbPurpose);
  const a = S.assignments.find(x => x.title === o.assign); const w = c && o.week !== "" ? c.weeks[Number(o.week)] : null; const st = o.mbAud === "student" ? findStudent(who) : null;
  const prior = who ? S.feedback.filter(r => norm(r.student) === norm(who)).sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0)).slice(0, 3) : [];
  const earlier = K("output").filter(x => x.type === "built" && (x.courseId || "") === (c?.id || "") && norm(x.student || "") === norm(who)).sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0)).slice(0, 6);
  const growth = { step: "Include one clear, concrete next step.", steps: "Include two or three concrete next steps.", challenge: "Include a challenge to go deeper than the minimum.", question: "End the body with one reflection question, and say it needs no reply.", goal: "Ask them to set one specific goal for themselves." }[o.mbGrowth] || "";
  const fmtLine = { paragraphs: "Flowing paragraphs, no headings.", headed: "Give each part a short heading in CAPITAL LETTERS on its own line.", scannable: "Short and scannable: paragraphs of one to three sentences.", steps: "Put the actions in numbered steps (1., 2., 3.) with a sentence before and after." }[o.mbFormat];
  let q = ""; if (o.mbQuote !== "none"){ const keep = S.settings.quoteStyle; S.settings.quoteStyle = o.mbQuote; const qt = o.mbQTheme === "same" ? theme : o.mbQTheme; q = quoteRule(true) + (qt ? "\n  The quote should speak to: " + qt + "." : ""); S.settings.quoteStyle = keep; }
  const n = num(o.words);
  const prompt = `You are drafting ${chan[2]} that a university nursing professor will send to ${o.mbAud === "class" ? "the whole class" : o.mbAud === "team" ? "one team, " + who : "one student"}.

PURPOSE
${purpose[2]}
${theme ? "\nTHEME TO CARRY THROUGH THE MESSAGE: " + theme : ""}
${growth ? "\nGROWTH: " + growth : ""}
${notes ? "\nPROFESSOR'S NOTES (follow them; they hold any facts, dates, or decisions):\n" + clip(notes, 2500) : ""}

CONTEXT
${c ? "Course: " + courseLabel(c) : "Course: not chosen"}${c?.notes ? "\nCourse notes: " + clip(c.notes, 500) : ""}
${levelLine(lk)}${o.mbAud === "student" ? "\nStudent first name: " + who + (st && rosterNote(st) ? "\nFrom the roster (background only, never recite it): " + rosterNote(st) : "") : ""}
${w ? `\nWeek ${w.n}: ${w.topic || ""}\nReadings: ${w.readings || "(none listed)"}\nDue: ${w.due || "(nothing listed)"}` : ""}
${a ? `\nASSIGNMENT: "${a.title}"\n${clip(a.directions, 1800)}` : ""}
${prior.length ? "\nRECENT FEEDBACK TO THIS STUDENT (background):\n" + prior.map(r => `[${r.assignmentTitle}] strength: ${r.strength || "-"} | next step: ${r.growth || "-"}`).join("\n") : ""}
${earlier.length ? "\nEARLIER MESSAGES THE PROFESSOR SENT HERE (do not repeat their wording or their quote; build on them):\n" + earlier.map(x => `${fmtDate(x.createdAt)}: ${x.title}`).join("\n") : ""}

FORMAT
${fmtLine} Length: ${n && n >= 20 ? "about " + Math.round(n) + " words" : MB_LEN[o.mbLen]}.
Tone for this message: ${MB_TONE[o.mbTone]}.
Do not promise a grade change, extension, or exception unless the notes state it. Where a fact or decision is missing, leave a placeholder in [square brackets].

${msgRules({ to: o.mbAud === "class" ? "the class" : o.mbAud === "team" ? "this team" : "this student", noNames: o.mbAud === "class", quote: false, lists: o.mbFormat === "steps" })}${q ? "\n- " + q : ""}
${o.mbAud === "student" ? `Open with "${who}," on its own line (after any subject line).` : ""}
Reply with only the message text.`;
  const ttl = `${chan[1]} · ${purpose[1]}${theme ? " · " + clip(theme, 50) : ""}${who ? " · " + who : ""}`;
  const meta = { student: who, courseId: c?.id || "", course: c?.name || "", extra: { channel: chan[1], purpose: purpose[1], theme: theme || "", tone: mbLabel("mbTone", o.mbTone), quote: mbLabel("mbQuote", o.mbQuote), quoteTheme: o.mbQuote === "none" ? "" : (o.mbQTheme === "same" ? theme : o.mbQTheme), audience: mbLabel("mbAud", o.mbAud), assignment: o.assign || "", week: w ? "Week " + w.n : "" } };
  MB.out.show("", ttl, meta);
  const r = await S.sample(prompt, { signal, cache: false, onText: ({ text }) => MB.out.stream(text) });
  MB.out.show((r.text || "").trim(), ttl, meta);
  const now = Date.now(); const cid = c?.id || "";
  await store.put({ kind: "mem", id: memId(cid, ""), courseId: cid, student: "", choices: o, updatedAt: now });
  if (who) await store.put({ kind: "mem", id: memId(cid, who), courseId: cid, student: who, choices: o, updatedAt: now });
  MB.key = cid + "|" + who; await MB.out.save(true);
  return "Written and saved to the log. Your choices are remembered for this course" + (who ? " and for " + who : "") + ".";
} }));
$("#mbLogDl").addEventListener("click", () => {
  const list = K("output").filter(o => o.type === "built" && courseMatch(o)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  if (!list.length){ setStatus("#mbLogStatus", "No messages in the log yet.", "err"); return; }
  downloadDoc("excel", null, [{ name: "Message log", aoa: [["Date", "Course", "Sent to", "Student or team", "Channel", "Purpose", "Theme", "Tone", "Quote", "Quote theme", "Assignment", "Week", "Posted", "Text"], ...list.map(o => { const m = o.meta || {}; return [isoDate(o.createdAt || Date.now()), o.course || "", m.audience || "", o.student || "", m.channel || "", m.purpose || "", m.theme || "", m.tone || "", m.quote || "", m.quoteTheme || "", m.assignment || "", m.week || "", o.posted ? "Yes" : "", o.text || ""]; })] }], "Message log", $("#mbLogStatus"));
});
