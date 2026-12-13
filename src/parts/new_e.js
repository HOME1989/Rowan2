
/* ---------- Boot ---------- */
function loadExample(){
  S.isExample = true; S.currentId = null; S.templateId = TEMPLATES[0].id;
  fillEditor({ ...TEMPLATES[0], level: EXAMPLE_RESULT.level, subject: EXAMPLE_RESULT.subject });
  $("#sName").value = EXAMPLE.student; sText.value = EXAMPLE.submission; updateSubCount();
  setStatus("#subStatus", "Example write-up. Click Clear student, then drop in a real paper.");
  S.result = EXAMPLE_RESULT; renderResult(EXAMPLE_RESULT); $("#resBadge").hidden = false;
}
LISTS.unshift(renderLibrary, renderHistory);
buildFocus();
applySettings();
whoMode();
loadExample();
coLoad(null); lbLoad(null); quRender(); mtLoad(null);
route();

(async () => {
  const [db, user, sample, dl] = await Promise.all([use("db"), use("user"), use("sample"), use("downloads")]);
  S.sample = sample; S.dl = dl;
  if (!sample){ $("#noClaude").hidden = false; $("#rubImgBtn").hidden = true; $("#tidyBtn").hidden = true; }
  else { try { const lim = await sample.limits(); S.imgLimits = lim?.images || null; } catch { S.imgLimits = null; } }
  if (!S.imgLimits){ $("#dropHint").textContent = ".docx, .pdf, or .txt"; $("#rubImgBtn").hidden = true; }
  if (!dl){ $("#expWord").hidden = $("#expExcel").hidden = true; setStatus("#expStatus", "Downloads aren't available in this view. Open the page in Claude to export."); }
  let uid = null; try { uid = user ? await user.id() : null; } catch { uid = null; }
  const startFromSettings = () => { if (!VIEWS.includes(location.hash.replace(/^#/, "")) && S.view === "home" && S.settings.startView !== "home") showView(S.settings.startView); };
  if (db && uid){
    S.db = db; S.uid = uid; $("#libMode").textContent = "Loading your saved work…";
    const slow = setTimeout(() => { $("#libMode").textContent = "Still loading. Check your connection."; }, 10000);
    db.collection("data/users/" + uid).onSnapshot((snap) => {
      clearTimeout(slow);
      const docs = snap.docs.map(d => d.data()).filter(d => d && typeof d === "object").map(d => d.kind === "settings" && !d.id ? { ...d, id: "settings" } : d).filter(d => d.id);
      $("#libMode").textContent = "Saved privately to your account";
      const st = docs.find(d => d.kind === "settings");
      if (st && !S.settingsLoaded){ S.settingsLoaded = true; S.settings = cleanSettings(st); applySettings(); startFromSettings(); }
      if (S.currentId && !docs.some(a => a.id === S.currentId)) S.currentId = null;
      setDocs(docs); if (!QU || !QU.length) { QU = null; quRender(); }
      if (!S.seeding){ S.seeding = true; seedStarters(); }
    }, () => { clearTimeout(slow); $("#libMode").textContent = "Saved work is unavailable right now"; });
  } else {
    $("#libMode").textContent = "Saved in this browser only";
    const docs = readLocal(); const st = docs.find(d => d.kind === "settings");
    if (st){ S.settings = cleanSettings(st); applySettings(); startFromSettings(); }
    setDocs(docs); QU = null; quRender(); seedStarters();
  }
})();
