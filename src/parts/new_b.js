
const DEFAULT_STRATEGIES =
`Retrieval practice: close the book and write or say what you remember before you check. Being tested beats rereading.
Spaced practice: several short sessions across the week work better than one long one.
Interleaving: mix topics and question types in the same session instead of finishing one topic at a time.
Self-explanation: for every practice question, say why the right answer is right and why each wrong answer is wrong.
Exam review: sort missed questions into "did not know it," "misread it," and "changed a right answer," and fix each kind differently.
Teach it: explain the concept out loud in plain words, as you would to a patient or a classmate.`;
const AI_STUDY = {
  bachelor: "Use AI as a tutor, not a writer. Ask it to quiz you, to explain a concept a second way, or to turn your notes into practice questions. Check every fact against your textbook, because AI states wrong things confidently. The work you submit must be your own thinking.",
  master: "Use AI to practice clinical reasoning. Ask it for practice cases, then ask it to argue against your decision so you have to defend it. Verify every drug fact, dose, and guideline against a primary source before you trust it. You should be able to explain the reasoning without the tool in front of you.",
  doctoral: "Use AI as a sparring partner for synthesis and critique. Ask it to find the gaps in your argument or to lay out the opposing evidence, then read the sources yourself. Never cite a source you have not opened, because AI invents references. Disclose AI use the way your program and target journal require."
};
const LEVELS = { bachelor: "bachelor's (undergraduate)", master: "master's (graduate)", doctoral: "doctoral (DNP or PhD)" };
const DEFAULT_QUOTES = [
  { t: "The secret of the care of the patient is in caring for the patient.", a: "Francis W. Peabody, The Care of the Patient (1927)" },
  { t: "Far and away the best prize that life has to offer is the chance to work hard at work worth doing.", a: "Theodore Roosevelt, Labor Day address (1903)" },
  { t: "Chance favors only the prepared mind.", a: "Louis Pasteur, lecture at Lille (1854)" },
  { t: "The very first requirement in a hospital is that it should do the sick no harm.", a: "Florence Nightingale, Notes on Hospitals (1863)" },
  { t: "I attribute my success to this: I never gave or took an excuse.", a: "Florence Nightingale, letter (1861)" },
  { t: "The reward of a thing well done is to have done it.", a: "Ralph Waldo Emerson, New England Reformers (1844)" }
];
const STARTERS = [
  { id: "fw-aacn-essentials", cat: "competency", always: true, title: "AACN Essentials: Core Competencies for Professional Nursing Education", version: "2026 edition (required under CCNE Standards effective January 1, 2027)",
    detail: "Starter with the 10 domain names only. Upload the full 2026 document to map to competencies and sub-competencies.",
    text: "Domain 1: Knowledge for Nursing Practice\nDomain 2: Person-Centered Care\nDomain 3: Population Health\nDomain 4: Scholarship for the Nursing Discipline\nDomain 5: Quality and Safety\nDomain 6: Interprofessional Partnerships\nDomain 7: Systems-Based Practice\nDomain 8: Informatics and Healthcare Technologies\nDomain 9: Professionalism\nDomain 10: Personal, Professional, and Leadership Development" },
  { id: "fw-ancc-pmhnp", cat: "certification", title: "ANCC PMHNP-BC Test Content Outline", version: "Starter: confirm against the current outline",
    detail: "Starter with content domain names only. Paste the current outline from ANCC to map to knowledge and skill statements.",
    text: "Domain I: Scientific Foundation\nDomain II: Advanced Practice Skills\nDomain III: Diagnosis and Treatment\nDomain IV: Psychotherapy and Related Theories\nDomain V: Ethics, Legal Principles and Cultural Care" },
  { id: "fw-ccne-standards", cat: "accreditation", title: "CCNE Standards for Accreditation", version: "Effective January 1, 2027", detail: "Empty. Paste or upload the standards and key elements." },
  { id: "fw-nonpf", cat: "competency", title: "NONPF Nurse Practitioner Role Core Competencies", version: "", detail: "Empty. Paste or upload the current competencies." },
  { id: "fw-aanpcb-pmhnp", cat: "certification", title: "AANPCB PMHNP certification exam blueprint", version: "", detail: "Empty. Paste or upload the current blueprint." },
  { id: "fw-ancc-fnp", cat: "certification", title: "ANCC FNP-BC Test Content Outline", version: "", detail: "Empty. Paste or upload the current outline." },
  { id: "fw-nclex", cat: "licensure", title: "NCLEX-RN Test Plan (NCSBN)", version: "", detail: "Empty. Paste or upload the current test plan." },
  { id: "fw-program", cat: "program", title: "Program outcomes", version: "", detail: "Empty. Paste your program's student learning outcomes." }
];
const FW_CATS = { competency: "Competencies and essentials", accreditation: "Accreditation standards", certification: "Certification exam blueprint", licensure: "Licensure exam plan", program: "Program or course outcomes", other: "Other" };

const DEFAULT_SETTINGS = { v: 3, signature: "Dr. White", length: "brief", tone: "warm", steps: 1, greeting: "none", focus: ["meaning"], question: false, practice: false, checkPlag: false, checkAI: false, voiceSample: "", avoid: "",
  challenge: "steady", level: "auto", closing: "none", quote: false, quoteClaude: false, noReply: false, standing: "", theme: "auto", startView: "home", courseId: "", strategies: "", aiStudy: "", setupId: "", words: 0, expressive: false, creative: false, styleAll: false, quoteStyle: "list", msgOpts: {}, msgSample: "", closingLine: "", customFocus: "", hidden: [], menuOrder: [], menuNames: {}, appTitle: "", seedV: 0 };
const FOCUS = [
  ["meaning", "Meaning of findings", "the meaning behind the work: why each piece of information is included, what it tells the clinician, and, where something is missing or normal, what the student would expect to see if a problem were present"],
  ["reasoning", "Clinical reasoning", "clinical reasoning: how the findings connect to each other and to a clinical impression or plan"],
  ["evidence", "Evidence and sources", "use of current evidence and scholarly sources to support the work"],
  ["writing", "Writing and APA", "clear professional writing, organization, and APA"],
  ["growth", "Professional growth", "the student's development as a professional and the habits that will carry into practice"],
  ["ethics", "Ethics and values", "ethical reasoning: the principles and values at stake and how the student weighs them"],
  ["safety", "Patient safety", "patient safety: accuracy, risk, monitoring, and what could harm a patient if missed"]
];

function customFocus(text){ return String(text || "").split("\n").map(x => x.trim()).filter(Boolean).slice(0, 12).map((line, i) => { const k = line.indexOf(":"); const label = (k > 0 ? line.slice(0, k) : line).trim().slice(0, 40); return ["c" + i + "-" + label.toLowerCase().replace(/[^a-z0-9]+/g, "-"), label, (k > 0 ? line.slice(k + 1).trim() : label) || label]; }); }
const allFocus = (st) => FOCUS.concat(customFocus((st || S.settings).customFocus));

/* ---------- State ---------- */
const S = {
  db: null, uid: null, sample: null, dl: null, imgLimits: null,
  docs: [], assignments: [], feedback: [], settings: { ...DEFAULT_SETTINGS }, settingsLoaded: false,
  currentId: null, templateId: TEMPLATES[0].id, isExample: true,
  sub: { images: [], kind: "", pages: null, format: "", figurePages: null }, subFileName: "",
  ctl: null, busy: false, result: null, queue: [], qCur: null
};

/* ---------- Capabilities and storage ---------- */
const use = (name) => (window.claude && window.claude.use) ? window.claude.use(name).catch(() => null) : Promise.resolve(null);
const remote = () => !!(S.db && S.uid);
const col = () => S.db.collection("data/users/" + S.uid);
const LOCAL_KEY = "faculty-toolbox-data";
function readLocal(){ try { const d = JSON.parse(localStorage.getItem(LOCAL_KEY) || "null"); return Array.isArray(d?.docs) ? d.docs : []; } catch { return []; } }
function writeLocal(docs){ try { localStorage.setItem(LOCAL_KEY, JSON.stringify({ docs })); return true; } catch { return false; } }
const K = (kind) => S.docs.filter(d => d.kind === kind);
const byId = (id) => S.docs.find(d => d.id === id);
function setDocs(docs){
  S.docs = docs; S.assignments = K("assignment"); S.feedback = K("feedback");
  refreshLists();
}
const chains = {};
function serial(id, fn){ const p = (chains[id] || Promise.resolve()).catch(() => {}).then(fn); chains[id] = p; return p; }
const clone = (x) => JSON.parse(JSON.stringify(x));
const store = {
  put(doc){ doc = clone(doc); return serial(doc.id, async () => {
    if (remote()) await col().doc(doc.id).set(doc);
    else { const docs = readLocal().filter(x => x.id !== doc.id).concat(doc); if (!writeLocal(docs)) throw { code: "quota_exceeded" }; }
    setDocs(S.docs.filter(x => x.id !== doc.id).concat(doc));
  }); },
  patch(id, kind, patch){ patch = clone(patch); return serial(id, async () => {
    if (remote()) await col().doc(id).update(patch);
    else { const docs = readLocal(); const x = docs.find(y => y.id === id); if (x){ Object.assign(x, patch); writeLocal(docs); } }
    const cur = byId(id); if (cur) setDocs(S.docs.map(x => x.id === id ? { ...x, ...patch } : x));
  }); },
  remove(id){ return serial(id, async () => {
    if (remote()) await col().doc(id).delete();
    else writeLocal(readLocal().filter(x => x.id !== id));
    setDocs(S.docs.filter(x => x.id !== id));
  }); },
  saveSettings(s){ return store.put({ kind: "settings", id: "settings", ...s }); }
};
const curCourse = () => byId(S.settings.courseId) || null;
const courseLabel = (c) => c ? [c.code, c.name].filter(Boolean).join(" ") + (c.term ? " · " + c.term : "") : "";
