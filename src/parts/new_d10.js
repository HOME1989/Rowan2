
/* ---------- Home insights: what the saved work says, for the working course ---------- */
function renderInsights(){
  const box = $("#homeInsight"); if (!box) return;
  const c = curCourse(); const DAY = 864e5; const now = Date.now();
  const recs = S.feedback.filter(r => inCourse(r, c)); const outs = K("output").filter(courseMatch); const st = computeStats(recs);
  $("#insightScope").textContent = c ? courseLabel(c) : "All courses";
  const kpi = (v, lab, cls) => h("div", { class: "kpi" + (cls ? " " + cls : "") }, h("b", null, String(v)), h("span", null, lab));
  const m = st.mean; const unposted = st.n - st.posted;
  $("#insightKpis").replaceChildren(
    kpi(st.n, "feedback letters saved"), kpi(st.students, "students with feedback"),
    kpi(m == null ? "n/a" : Math.round(m) + "%", "average rubric score", m == null ? "" : m >= 85 ? "good" : m >= 75 ? "warn" : "bad"),
    kpi(outs.length, "messages and announcements"), kpi(K("exam").filter(courseMatch).length, "exams analyzed"));
  const bar = (name, pct, val, cls) => h("div", { class: "hbar" }, h("span", { class: "nm", title: name }, name), h("span", { class: "bar " + (cls || "") }, h("i", { style: "width:" + Math.max(0, Math.min(100, pct)).toFixed(0) + "%" })), h("span", { class: "v" }, val));
  const blocks = [];
  if (st.nScored){
    const top = Math.max(...st.buckets.map(b => b[1]), 1);
    blocks.push(h("div", { class: "block" }, h("span", { class: "label" }, "Score spread (" + st.nScored + " scored)"), ...st.buckets.map(([n, v], i) => bar(n, v / top * 100, String(v), i === 0 ? "ok" : i === 3 ? "low" : i === 2 ? "mid" : ""))));
  }
  if (st.criteria.length){
    blocks.push(h("div", { class: "block" }, h("span", { class: "label" }, "Rubric criteria needing the most help"), ...st.criteria.slice(0, 4).map(x => bar(x.name, x.avg, Math.round(x.avg) + "%", x.avg >= 85 ? "ok" : x.avg >= 75 ? "mid" : "low"))));
  }
  const weeks = Array(8).fill(0); for (const x of [...recs, ...outs]){ const w = Math.floor((now - (x.createdAt || 0)) / (7 * DAY)); if (w >= 0 && w < 8) weeks[7 - w]++; }
  if (weeks.some(Boolean)){
    const mx = Math.max(...weeks);
    blocks.push(h("div", { class: "block" }, h("span", { class: "label" }, "Your activity, last 8 weeks"), h("div", { class: "spark", role: "img", "aria-label": "Items written per week: " + weeks.join(", ") }, ...weeks.map(v => h("i", { style: "height:" + (v / mx * 100).toFixed(0) + "%", title: v + " written" }))), h("div", { class: "sparkx" }, h("span", null, "8 weeks ago"), h("span", null, "this week: " + weeks[7]))));
  }
  const mix = new Map(); for (const o of outs){ const k = o.meta?.purpose || ({ announcement: "Announcement", built: "Message", outline: "Study outline", report: "Report" })[o.type] || "Other"; mix.set(k, (mix.get(k) || 0) + 1); }
  if (mix.size){ const rows = [...mix].sort((a, b) => b[1] - a[1]).slice(0, 5); blocks.push(h("div", { class: "block" }, h("span", { class: "label" }, "What you have been sending"), ...rows.map(([n, v]) => bar(n, v / rows[0][1] * 100, String(v))))); }
  $("#homeInsight").replaceChildren(...blocks);
  const notes = []; const add = (cls, tag, text) => notes.push(h("li", null, h("span", { class: "pill " + cls }, tag), h("span", null, text)));
  if (!K("course").length) add("info", "Set up", "Add a course in Library so weeks, objectives, and textbooks flow into everything you write.");
  if (st.criteria.length && st.criteria[0].avg < 80) add("bad", "Teach", `"${st.criteria[0].name}" is the weakest rubric area at ${Math.round(st.criteria[0].avg)}% across ${st.criteria[0].n} papers. Consider a class message or a worked example.`);
  if (st.reqs.length && st.reqs[0].partial + st.reqs[0].missing > 0) add("warn", "Pattern", `"${clip(st.reqs[0].name, 90)}" was partly met or missing in ${st.reqs[0].partial + st.reqs[0].missing} papers.`);
  if (st.review) add("warn", "Review", `${st.review} feedback ${st.review === 1 ? "letter has" : "letters have"} rubric rows waiting for your score.`);
  if (unposted > 0) add("info", "Post", `${unposted} of ${st.n} feedback letters are not marked as posted.`);
  if (st.flagPlag + st.flagAI) add("bad", "Integrity", `${st.flagPlag + st.flagAI} integrity ${st.flagPlag + st.flagAI === 1 ? "flag needs" : "flags need"} your judgment. These are prompts to look, not findings.`);
  if (st.late) add("info", "Late", `${st.late} submissions came in late.`);
  const last = new Map(); for (const o of outs) if (o.student) last.set(norm(o.student), Math.max(last.get(norm(o.student)) || 0, o.createdAt || 0));
  for (const r of recs) if (r.student && !r.group) last.set(norm(r.student), Math.max(last.get(norm(r.student)) || 0, r.createdAt || 0));
  const quiet = [...last.values()].filter(t => now - t > 21 * DAY).length; if (quiet) add("warn", "Reach out", `${quiet} ${quiet === 1 ? "student has" : "students have"} had nothing from you in over three weeks.`);
  const lastClass = Math.max(0, ...outs.filter(o => !o.student).map(o => o.createdAt || 0)); if (K("course").length && (!lastClass || now - lastClass > 10 * DAY)) add("info", "Class", lastClass ? `Your last class-wide message was ${Math.floor((now - lastClass) / DAY)} days ago.` : "No class-wide message saved yet for this course.");
  if (m != null && m >= 85 && !(st.criteria[0]?.avg < 80)) add("good", "Strong", `The class is averaging ${Math.round(m)}%. A recognition message would land well.`);
  if (!notes.length) add("good", st.n ? "Clear" : "Start", st.n ? "Nothing needs your attention right now." : "Insights appear here as you save feedback, messages, and exams.");
  $("#insightNotes").replaceChildren(...notes.slice(0, 6));
}
LISTS.push(renderInsights);
