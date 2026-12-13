
/* ---------- Standards and blueprints: starters you can edit, replace, or retire ---------- */
async function seedStarters(){
  if (S.settings.seedV >= 1) return;
  try {
    for (const x of STARTERS){ if (!byId(x.id)) await store.put({ kind: "lib", type: "framework", scope: "program", courseId: "", detail: "", text: "", always: false, retired: false, starter: true, ...x, updatedAt: Date.now() }); }
    S.settings.seedV = 1; await store.saveSettings(S.settings);
  } catch (e){ console.error(e); }
}

/* ---------- Mapping one assignment to objectives, competencies, and blueprints ---------- */
async function mapAssignment(a, srcs, signal){
  const out = await S.sample.json(`Map this course assignment to the objectives, domains, clinical competencies, or exam blueprint areas it genuinely assesses, for a nursing professor's program reporting.

ASSIGNMENT: ${a.title}
DIRECTIONS:
${clip(a.directions, 6000)}
${a.rubric ? "\nRUBRIC:\n" + clip(a.rubric, 3000) : ""}

MAPPING SOURCES
${libBlock(srcs, "M", 30000)}

Choose only items the assignment directly requires students to demonstrate. At most 4 items per source, and consider every source. Copy each item exactly from the source text. Never invent an objective, competency, or blueprint area.
Reply with only a JSON array: [{"s":"M1","item":""}]. Reply [] if nothing fits.`, { signal, cache: false });
  return (Array.isArray(out) ? out : []).map(m => { const mm = String(m?.s || "").match(/^M(\d+)$/i); const s = mm ? srcs[Number(mm[1]) - 1] : null; return s && cell(m.item) ? { source: clip(s.title, 160), item: clip(cell(m.item), 300) } : null; }).filter(Boolean).slice(0, 40);
}
const amDoc = () => S.currentId ? byId("amap-" + S.currentId) : null;
async function amSave(maps){ const a = byId(S.currentId); if (!a) return; await store.put({ kind: "amap", id: "amap-" + a.id, title: a.title, maps, updatedAt: Date.now() }); }
function renderAM(){
  if ($("#v-feedback").hidden) return;
  const d = amDoc(); const maps = d?.maps || []; const box = $("#amList");
  box.replaceChildren(...maps.map((m, i) => h("span", { class: "chip" }, h("b", null, clip(m.source, 28)), clip(m.item, 90), h("button", { class: "btn link danger", type: "button", "aria-label": "Remove", onclick: () => amSave(maps.filter((_, j) => j !== i)).catch(() => {}) }, "×"))));
  if (!maps.length) box.append(h("span", { class: "hint" }, S.currentId ? "Not mapped yet." : "Save this assignment to your library first, then map it."));
  const srcs = mapSources(curCourse()); fillSelect($("#amSrc"), srcs.length ? srcs.map(s => [s.title, clip(s.title, 60)]) : [["", "Add objectives or standards in Library"]]);
  $("#amCount").textContent = maps.length ? maps.length + " mapped" : "";
}
LISTS.push(renderAM);
$("#libSelect").addEventListener("change", () => refreshLists());
$("#amGo").addEventListener("click", () => runGen({ goBtn: $("#amGo"), statusSel: "#amStatus", work: async (signal) => {
  const a = byId(S.currentId); if (!a) fail("Save this assignment to your library first.");
  const srcs = mapSources(curCourse()).slice(0, 8); if (!srcs.length) fail("There is nothing to map to yet. Add course objectives, clinical competencies, or a standard with contents in Library.");
  const maps = await mapAssignment(a, srcs, signal); await amSave(maps);
  return maps.length ? `Mapped to ${maps.length} item${maps.length === 1 ? "" : "s"} across ${new Set(maps.map(m => m.source)).size} source(s). Remove any that don't fit.` : "Nothing in your sources fit this assignment.";
} }));
$("#amAddBtn").addEventListener("click", async () => {
  const src = $("#amSrc").value, item = $("#amAdd").value.trim(); if (!S.currentId){ setStatus("#amStatus", "Save this assignment first.", "err"); return; }
  if (!src || !item){ setStatus("#amStatus", "Choose a source and type the objective or competency.", "err"); return; }
  try { await amSave((amDoc()?.maps || []).concat({ source: src, item: item.slice(0, 300) })); $("#amAdd").value = ""; setStatus("#amStatus", "Added.", "ok"); } catch { setStatus("#amStatus", "Couldn't save.", "err"); }
});

/* ---------- Your own message types ---------- */
const MT = { id: null };
function mtLoad(m){ MT.id = m?.id || null; $("#mtName").value = m?.name || ""; $("#mtText").value = m?.instructions || ""; $("#mtWhere").value = m?.where || "both"; $("#mtDel").hidden = !m; }
function renderMT(){
  if ($("#v-setup").hidden) return;
  const list = K("mtype").sort(byName);
  $("#mtList").replaceChildren(...list.map(m => h("li", { class: m.id === MT.id ? "cur" : "" }, h("div", { style: "min-width:0" }, h("div", { class: "who" }, m.name), h("div", { class: "pre" }, m.instructions)), h("div", { class: "row" }, h("button", { class: "btn", type: "button", onclick: () => { mtLoad(m); renderMT(); } }, "Edit")))));
  if (!list.length) $("#mtList").append(h("li", null, h("p", { class: "empty" }, "None yet. A message type is a reusable instruction, such as \"Sunday night pep talk\" or \"Clinical pearls from this week's papers.\"")));
}
LISTS.push(renderMT);
$("#mtNew").addEventListener("click", () => { mtLoad(null); renderMT(); $("#mtName").focus(); });
$("#mtSave").addEventListener("click", async () => {
  const name = $("#mtName").value.trim(), text = $("#mtText").value.trim();
  if (!name || !text){ setStatus("#mtStatus", "Give it a name and say what the message should do.", "err"); return; }
  const id = MT.id || rid("m");
  try { await store.put({ kind: "mtype", id, name: name.slice(0, 80), instructions: text.slice(0, 2000), where: $("#mtWhere").value, updatedAt: Date.now() }); MT.id = id; $("#mtDel").hidden = false; setStatus("#mtStatus", "Saved. It now appears under Kind of message.", "ok"); }
  catch { setStatus("#mtStatus", "Couldn't save.", "err"); }
});
arm($("#mtDel"), async () => { if (!MT.id) return; try { await store.remove(MT.id); mtLoad(null); setStatus("#mtStatus", "Deleted.", "ok"); } catch { setStatus("#mtStatus", "Couldn't delete.", "err"); } });

/* ---------- Menu and screen names ---------- */
const MENU_NAMES = { home: "Home", feedback: "Courses and Assignments", exams: "Exam Analysis", announcements: "Announcements", reports: "Reports and Outcomes", library: "Library", setup: "Setup and Sharing" };
function menuOrder(){ const o = (S.settings.menuOrder || []).filter(v => VIEWS.includes(v)); return o.concat(VIEWS.filter(v => !o.includes(v))); }
const menuLabel = (v) => (S.settings.menuNames || {})[v] || MENU_NAMES[v];
function applyMenu(){
  const nav = $(".menu"); const hid = S.settings.hidden || [];
  for (const v of menuOrder()){ const a = $(`.menu a[data-v=${v}]`); a.hidden = hid.includes(v) && v !== "setup"; a.textContent = menuLabel(v); nav.append(a); }
  $("h1").textContent = S.settings.appTitle || "Faculty - toolbox";
  const box = $("#muList"); const ord = menuOrder();
  box.replaceChildren(...ord.map((v, i) => {
    const name = h("input", { type: "text", value: menuLabel(v), "aria-label": "Name for " + MENU_NAMES[v] });
    name.addEventListener("change", () => { S.settings.menuNames = { ...(S.settings.menuNames || {}), [v]: name.value.trim().slice(0, 40) }; saveSettingsSoon(); applyMenu(); refreshLists(); });
    const move = (d) => { const o = menuOrder(); const j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; S.settings.menuOrder = o; saveSettingsSoon(); applyMenu(); refreshLists(); };
    return h("div", { class: "quoteRow" }, name,
      h("label", { class: "ck" }, h("input", { type: "checkbox", checked: !hid.includes(v), disabled: v === "setup", onchange: (e) => { const s = new Set(S.settings.hidden || []); if (e.target.checked) s.delete(v); else s.add(v); S.settings.hidden = [...s]; saveSettingsSoon(); applyMenu(); refreshLists(); } }), "Show"),
      h("span", { class: "row" }, h("button", { class: "btn", type: "button", "aria-label": "Move up", onclick: () => move(-1) }, "↑"), h("button", { class: "btn", type: "button", "aria-label": "Move down", onclick: () => move(1) }, "↓")));
  }));
}
$("#muTitle").addEventListener("change", () => { S.settings.appTitle = $("#muTitle").value.trim().slice(0, 60); saveSettingsSoon(); applyMenu(); });

/* ---------- Report sections and the objectives crosswalk ---------- */
const RPX = { hidden: new Set() };
function renderRPSections(heads){
  const keys = [...new Set(heads.map(x => x.split(":")[0]))];
  $("#rpSections").replaceChildren(...keys.map(k => h("label", { class: "ck" }, h("input", { type: "checkbox", checked: !RPX.hidden.has(k), onchange: (e) => { if (e.target.checked) RPX.hidden.delete(k); else RPX.hidden.add(k); renderRP(); } }), k)));
}
$("#rpXwalk").addEventListener("click", () => runGen({ goBtn: $("#rpXwalk"), statusSel: "#rpMapStatus", work: async (signal) => {
  const c = ($("#rpScope").value === "course" ? byId($("#rpPick").value) : null) || curCourse(); if (!c) fail("Choose a course first.");
  const goals = [c.objectives, c.competencies].filter(x => x && x.trim()).join("\n"); if (!goals.trim()) fail("This course has no objectives or clinical competencies yet. Add them in Library.");
  const srcs = checkedItems($("#rpMapSrc")).filter(s => !String(s.id).startsWith("co-")); if (!srcs.length) fail("Tick at least one standard or blueprint to crosswalk against.");
  const out = await S.sample.json(`Crosswalk a nursing course's objectives and clinical competencies to the standards and exam blueprints below, for accreditation reporting.

COURSE: ${courseLabel(c)}
OBJECTIVES AND CLINICAL COMPETENCIES (one per line):
${clip(goals, 8000)}

STANDARDS AND BLUEPRINTS
${libBlock(srcs, "M", 30000)}

For each objective or competency, list the items in each source that it genuinely addresses (at most 3 per source). Copy the objective and each item exactly from the text above. Never invent an item. Skip pairs that do not fit.
Reply with only a JSON array: [{"obj":"","s":"M1","item":""}]`, { signal, cache: false });
  const rows = (Array.isArray(out) ? out : []).map(m => { const mm = String(m?.s || "").match(/^M(\d+)$/i); const s = mm ? srcs[Number(mm[1]) - 1] : null; return s && cell(m.item) && cell(m.obj) ? { obj: clip(cell(m.obj), 300), source: clip(s.title, 160), item: clip(cell(m.item), 300) } : null; }).filter(Boolean).slice(0, 150);
  if (!rows.length) fail("No matches came back. Check that the standards you ticked have their contents saved in Library.");
  await store.patch(c.id, "course", { xwalk: rows, xwalkAt: Date.now() }); renderRP();
  return `Crosswalk saved: ${rows.length} links. It appears in the report for this course. Review it before you rely on it.`;
} }));
