
/* ---------- Voice settings ---------- */
function cleanSettings(s){
  const o = { ...DEFAULT_SETTINGS };
  if (!s || typeof s !== "object") return o;
  if (typeof s.signature === "string") o.signature = s.signature.slice(0, 200);
  if (["brief", "standard", "detailed"].includes(s.length)) o.length = s.length;
  if (["warm", "professional", "direct", "challenge"].includes(s.tone)) o.tone = s.tone;
  if (Number(s.steps) === 2) o.steps = 2;
  if (Number(s.v) >= 2 && ["name", "hi", "dear", "none"].includes(s.greeting)) o.greeting = s.greeting;
  if (typeof s.customFocus === "string") o.customFocus = s.customFocus.slice(0, 2000);
  if (Array.isArray(s.focus)) o.focus = s.focus.filter(k => allFocus(o).some(f => f[0] === k));
  o.question = !!s.question; o.practice = !!s.practice; o.checkPlag = !!s.checkPlag; o.checkAI = !!s.checkAI;
  if (typeof s.voiceSample === "string") o.voiceSample = s.voiceSample.slice(0, 6000);
  if (typeof s.avoid === "string") o.avoid = s.avoid.slice(0, 1000);
  if (["gentle", "steady", "high"].includes(s.challenge)) o.challenge = s.challenge;
  if (["auto", "bachelor", "master", "doctoral"].includes(s.level)) o.level = s.level;
  if (["none", "invite", "encourage"].includes(s.closing)) o.closing = s.closing;
  o.quote = !!s.quote; o.quoteClaude = !!s.quoteClaude; o.noReply = !!s.noReply; o.expressive = !!s.expressive; o.creative = !!s.creative; o.styleAll = !!s.styleAll;
  if (["list", "own", "either"].includes(s.quoteStyle)) o.quoteStyle = s.quoteStyle;
  if (typeof s.standing === "string") o.standing = s.standing.slice(0, 3000);
  if (["auto", "light", "dark"].includes(s.theme)) o.theme = s.theme;
  if (["home", "feedback", "exams", "announcements", "reports", "library"].includes(s.startView)) o.startView = s.startView;
  if (typeof s.courseId === "string") o.courseId = s.courseId.slice(0, 120);
  if (typeof s.strategies === "string") o.strategies = s.strategies.slice(0, 4000);
  if (typeof s.aiStudy === "string") o.aiStudy = s.aiStudy.slice(0, 3000);
  if (typeof s.setupId === "string") o.setupId = s.setupId.slice(0, 120);
  const w = Math.round(Number(s.words)); if (w >= 30 && w <= 1500) o.words = w;
  if (Array.isArray(s.hidden)) o.hidden = s.hidden.filter(x => typeof x === "string").slice(0, 10);
  if (Array.isArray(s.menuOrder)) o.menuOrder = s.menuOrder.filter(x => typeof x === "string").slice(0, 10);
  if (s.menuNames && typeof s.menuNames === "object"){ o.menuNames = {}; for (const [k, v] of Object.entries(s.menuNames)) if (typeof v === "string" && v.trim()) o.menuNames[String(k).slice(0, 20)] = v.slice(0, 40); }
  if (typeof s.appTitle === "string") o.appTitle = s.appTitle.slice(0, 60);
  if (typeof s.msgSample === "string") o.msgSample = s.msgSample.slice(0, 6000);
  if (typeof s.closingLine === "string") o.closingLine = s.closingLine.slice(0, 500);
  if (s.msgOpts && typeof s.msgOpts === "object"){ try { if (JSON.stringify(s.msgOpts).length < 6000) o.msgOpts = clone(s.msgOpts); } catch {} }
  if (Number(s.seedV) >= 1) o.seedV = 1;
  return o;
}
/* The parts of settings that make up a "setup" (the feedback voice) */
const VOICE_KEYS = ["signature", "length", "tone", "steps", "greeting", "focus", "question", "practice", "checkPlag", "checkAI", "voiceSample", "avoid", "challenge", "level", "closing", "quote", "quoteClaude", "noReply", "standing", "words", "customFocus", "expressive", "creative", "styleAll", "quoteStyle"];
const voiceOf = (s) => { const o = {}; for (const k of VOICE_KEYS) o[k] = clone(s[k] ?? DEFAULT_SETTINGS[k]); return o; };
function buildFocus(){
  const box = $("#focusBox"); box.replaceChildren();
  for (const [k, label] of allFocus()){
    const l = el("label", "ck"); const c = el("input"); c.type = "checkbox"; c.id = "focus-" + k; c.value = k;
    c.addEventListener("change", settingsChanged);
    l.append(c, document.createTextNode(label)); box.append(l);
  }
}
function applyTheme(){ const t = S.settings.theme; if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
function applySettings(){
  const s = S.settings;
  $("#sigInput").value = s.signature ?? "";
  ({ standard: $("#lenStd"), detailed: $("#lenDet") }[s.length] || $("#lenBrief")).checked = true;
  ({ professional: $("#tonePro"), direct: $("#toneDirect"), challenge: $("#toneChal") }[s.tone] || $("#toneWarm")).checked = true;
  ({ gentle: $("#chalGentle"), high: $("#chalHigh") }[s.challenge] || $("#chalSteady")).checked = true;
  (Number(s.steps) === 2 ? $("#steps2") : $("#steps1")).checked = true;
  $("#greet").value = s.greeting || "none";
  $("#levelSel").value = s.level || "auto"; $("#closingSel").value = s.closing || "none";
  buildFocus(); for (const [k] of allFocus()){ const c = $("#focus-" + k); if (c) c.checked = (s.focus || []).includes(k); }
  $("#lenWords").value = s.words || ""; $("#suFocus").value = s.customFocus || ""; $("#muTitle").value = s.appTitle || ""; applyMenu();
  $("#suMsgSample").value = s.msgSample || ""; $("#suClosingLine").value = s.closingLine || ""; if (typeof MSGO !== "undefined") MSGO.forEach(m => m.render());
  $("#optQuestion").checked = !!s.question; $("#optPractice").checked = !!s.practice;
  $("#optQuote").checked = !!s.quote; $("#optNoReply").checked = !!s.noReply;
  $("#optExpressive").checked = !!s.expressive; $("#optCreative").checked = !!s.creative; $("#optStyle").checked = !!s.styleAll; $("#quoteStyle").value = s.quoteStyle || "list";
  $("#optPlag").checked = !!s.checkPlag; $("#optAI").checked = !!s.checkAI;
  $("#voiceSample").value = s.voiceSample || ""; $("#avoidList").value = s.avoid || ""; $("#standing").value = s.standing || "";
  if (s.voiceSample || s.avoid || s.standing) $("#voiceDetails").open = true;
  $("#suStart").value = s.startView; $("#suTheme").value = s.theme;
  $("#suStrat").value = s.strategies || DEFAULT_STRATEGIES; $("#suAI").value = s.aiStudy || "";
  $("#quClaude").checked = !!s.quoteClaude;
  ["#cfQuote", "#exQuote", "#anQuote"].forEach(id => { $(id).checked = !!s.quote; });
  applyTheme();
}
function readVoiceForm(){
  return {
    signature: $("#sigInput").value.trim(),
    length: document.querySelector("input[name=len]:checked")?.value,
    tone: document.querySelector("input[name=tone]:checked")?.value,
    challenge: document.querySelector("input[name=chal]:checked")?.value,
    steps: document.querySelector("input[name=steps]:checked")?.value,
    greeting: $("#greet").value, level: $("#levelSel").value, closing: $("#closingSel").value,
    focus: allFocus().map(f => f[0]).filter(k => $("#focus-" + k)?.checked), words: $("#lenWords").value,
    question: $("#optQuestion").checked, practice: $("#optPractice").checked,
    quote: $("#optQuote").checked, noReply: $("#optNoReply").checked, expressive: $("#optExpressive").checked, creative: $("#optCreative").checked, styleAll: $("#optStyle").checked, quoteStyle: $("#quoteStyle").value,
    checkPlag: $("#optPlag").checked, checkAI: $("#optAI").checked,
    voiceSample: $("#voiceSample").value, avoid: $("#avoidList").value, standing: $("#standing").value
  };
}
function saveSettingsSoon(){ later("settings", 900, () => store.saveSettings(S.settings).catch(() => {})); }
function settingsChanged(){
  const strat = $("#suStrat").value.trim();
  S.settings = cleanSettings({ ...S.settings, v: 3, ...readVoiceForm(), customFocus: $("#suFocus").value, msgSample: $("#suMsgSample").value, closingLine: $("#suClosingLine").value.trim(),
    quoteClaude: $("#quClaude").checked, startView: $("#suStart").value, theme: $("#suTheme").value,
    strategies: strat === DEFAULT_STRATEGIES.trim() ? "" : strat, aiStudy: $("#suAI").value.trim() });
  applyTheme(); saveSettingsSoon();
}
["#sigInput", "#voiceSample", "#avoidList", "#standing", "#suStrat", "#suAI", "#lenWords", "#suMsgSample", "#suClosingLine"].forEach(id => $(id).addEventListener("input", settingsChanged));
["#greet", "#levelSel", "#closingSel", "#optQuestion", "#optPractice", "#optQuote", "#optNoReply", "#optExpressive", "#optCreative", "#optStyle", "#quoteStyle", "#optPlag", "#optAI", "#quClaude", "#suStart", "#suTheme"].forEach(id => $(id).addEventListener("change", settingsChanged));
document.querySelectorAll("input[name=len],input[name=tone],input[name=steps],input[name=chal]").forEach(r => r.addEventListener("change", settingsChanged));
$("#suFocus").addEventListener("change", () => { const keep = readVoiceForm().focus; S.settings.customFocus = $("#suFocus").value; S.settings.focus = keep; buildFocus(); for (const [k] of allFocus()){ const c = $("#focus-" + k); if (c) c.checked = keep.includes(k); } settingsChanged(); });
$("#suStratReset").addEventListener("click", () => { $("#suStrat").value = DEFAULT_STRATEGIES; settingsChanged(); });
