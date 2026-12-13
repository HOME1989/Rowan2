import re, pathlib
R = pathlib.Path('/home/claude/ft')
L = (R / 'orig.html').read_text().split('\n')
seg = lambda a, b: '\n'.join(L[a - 1:b])   # 1-based inclusive
P = lambda n: (R / 'parts' / n).read_text()

def rep(s, a, b, count=1):
    assert s.count(a) == count, (s.count(a), a[:80])
    return s.replace(a, b)

# ---------------- CSS ----------------
css = seg(7, 159) + P('extra.css')
css += '\ninput[type=date]{width:100%;font:inherit;font-size:14.5px;color:var(--ink);background:var(--field);border:1px solid var(--line);border-radius:6px;padding:8px 10px}\n.chip .btn.link{padding:0 2px;line-height:1}\n'
css += P('theme.css')
css = rep(css, ".wrap{max-width:1200px;margin:0 auto;padding-inline:20px;padding-block:28px 56px;display:grid;gap:22px}\n", "")

# ---------------- Desk HTML (orig grid) ----------------
desk = seg(173, 456)
desk = re.sub(r'\n        <div class="row split">\n          <span class="row">\n            <button class="btn link" id="backupBtn".*?</div>\n      </section>',
              '\n        <div class="row"><button class="btn link" id="deskBackup" type="button">Back up, restore, or share (Setup)</button></div>\n      </section>', desk, count=1, flags=re.S)
assert 'deskBackup' in desk
desk = rep(desk, '<span id="libMode" class="meta"></span>', '<span class="meta">Reused for every student</span>')
desk = rep(desk, '<input type="text" id="aCourse" autocomplete="off">', '<input type="text" id="aCourse" autocomplete="off" list="courseNames"><datalist id="courseNames"></datalist>')
desk = rep(desk, '''          <span class="meta">Applies to every assignment</span>
        </div>''', '''          <span class="meta">Applies to everything you write</span>
        </div>
        <div class="field">
          <label for="setupSel">Saved setup</label>
          <div class="row"><select id="setupSel" style="flex:1;min-width:0"></select><button class="btn link" id="setupManage" type="button">Save or manage setups</button></div>
        </div>''')
desk = rep(desk, '''          <div class="optrow">
            <span class="label">Next steps</span>''', '''          <div class="optrow">
            <span class="label">Challenge</span>
            <span class="seg" role="radiogroup" aria-label="Challenge level">
              <input type="radio" name="chal" id="chalGentle" value="gentle"><label for="chalGentle">Gentle</label>
              <input type="radio" name="chal" id="chalSteady" value="steady"><label for="chalSteady">Steady</label>
              <input type="radio" name="chal" id="chalHigh" value="high"><label for="chalHigh">High bar</label>
            </span>
          </div>
          <div class="optrow">
            <label class="label" for="levelSel">Level</label>
            <select id="levelSel" style="max-width:260px">
              <option value="auto">Detect from the work</option>
              <option value="bachelor">Bachelor's</option>
              <option value="master">Master's</option>
              <option value="doctoral">Doctoral</option>
            </select>
          </div>
          <div class="optrow">
            <span class="label">Next steps</span>''')
desk = rep(desk, '''              <option value="dear">Dear Jordan,</option>
            </select>
          </div>''', '''              <option value="dear">Dear Jordan,</option>
            </select>
          </div>
          <div class="optrow">
            <label class="label" for="closingSel">Closing</label>
            <select id="closingSel" style="max-width:260px">
              <option value="none">Straight to the sign-off</option>
              <option value="invite">Invite them to reach out</option>
              <option value="encourage">End with encouragement</option>
            </select>
          </div>''')
desk = rep(desk, '''              <label class="ck"><input type="checkbox" id="optPractice">Tie the next step to future practice</label>''',
           '''              <label class="ck"><input type="checkbox" id="optNoReply">Say the question needs no reply</label>
              <label class="ck"><input type="checkbox" id="optPractice">Tie the next step to future practice</label>
              <label class="ck"><input type="checkbox" id="optQuote">Add a motivational quote</label>''')
desk = rep(desk, '''          <div class="optrow">
            <span class="label">Integrity</span>''', '''          <div class="optrow">
            <span class="label">Human touch</span>
            <span class="wrapopts">
              <label class="ck"><input type="checkbox" id="optStyle">Model on my example message</label>
              <label class="ck"><input type="checkbox" id="optCreative">Creative examples and context</label>
              <label class="ck"><input type="checkbox" id="optExpressive">My emphasis: CAPITALS and !!</label>
            </span>
          </div>
          <div class="optrow">
            <label class="label" for="quoteStyle">Quotes</label>
            <select id="quoteStyle" style="max-width:320px">
              <option value="list">From my quote list</option>
              <option value="own">An original line in my voice</option>
              <option value="either">Either, whichever fits</option>
            </select>
          </div>
          <div class="optrow">
            <span class="label">Integrity</span>''')
desk = rep(desk, '''              <span class="hint">Separate with commas. Common AI phrases are already blocked.</span>
            </div>''', '''              <span class="hint">Separate with commas. Common AI phrases are already blocked.</span>
            </div>
            <div class="field">
              <label for="standing">Standing instructions for everything you write</label>
              <textarea id="standing" rows="3" placeholder="e.g., Always connect the feedback to safe prescribing. Never comment on formatting unless it gets in the way."></textarea>
            </div>''')
desk = rep(desk, '''        <div class="two">
          <div class="field">
            <label for="sName">Student first name</label>
            <input type="text" id="sName" autocomplete="off">
          </div>''', '''        <div class="optrow">
          <span class="label">Feedback for</span>
          <span class="seg" role="radiogroup" aria-label="Feedback for">
            <input type="radio" name="who" id="whoOne" value="one" checked><label for="whoOne">One student</label>
            <input type="radio" name="who" id="whoGroup" value="group"><label for="whoGroup">A group</label>
          </span>
        </div>
        <div class="two" id="gWrap" hidden>
          <div class="field">
            <label for="gMembers">Group members <span class="hint">(first names)</span></label>
            <input type="text" id="gMembers" autocomplete="off" placeholder="e.g., Ana, Marcus, Priya">
          </div>
          <div class="field">
            <label for="gPick">From the roster</label>
            <select id="gPick"></select>
          </div>
          <div class="field">
            <label for="gKind">Kind of feedback</label>
            <select id="gKind"></select>
          </div>
          <div class="field">
            <label for="gType">Type of work</label>
            <select id="gType"></select>
          </div>
          <label class="ck"><input type="checkbox" id="gTeamwork">Comment on how the team's parts fit together</label>
        </div>
        <div class="two">
          <div class="field">
            <label for="sName" id="sNameLabel">Student first name</label>
            <input type="text" id="sName" autocomplete="off" list="rosterNames"><datalist id="rosterNames"></datalist>
          </div>''')
desk = rep(desk, """        <div class="field">
          <div class="row split">
            <label for="aDirections">Directions</label>""", """        <div class="two">
          <div class="field">
            <label for="aSubject">Subject <span class="hint">(type your own, or leave blank to detect)</span></label>
            <input type="text" id="aSubject" autocomplete="off" placeholder="e.g., Advanced psychopharmacology">
          </div>
          <div class="field">
            <label for="aLevel">Level <span class="hint">(type your own, or leave blank to detect)</span></label>
            <input type="text" id="aLevel" autocomplete="off" placeholder="e.g., Graduate · PMHNP">
          </div>
        </div>
        <div class="field">
          <div class="row split">
            <label for="aDirections">Directions</label>""")
desk = rep(desk, '<label for="aCourse">Course <span class="hint">(optional)</span></label>', '<label for="aCourse">Course <span class="hint">(required)</span></label>')
desk = rep(desk, """        <div class="row split">
          <span id="saveStatus" class="status"></span>""", """        <details id="amDetails">
          <summary>Mapped to objectives, competencies, and exam blueprints (for you only) <span id="amCount" class="meta"></span></summary>
          <div class="stack">
            <div class="chips" id="amList"></div>
            <div class="row"><select id="amSrc" style="flex:1;min-width:140px" aria-label="Source"></select><input type="text" id="amAdd" placeholder="Add an objective or competency by hand" style="flex:2;min-width:160px" autocomplete="off"><button class="btn" id="amAddBtn" type="button">Add</button></div>
            <div class="row split"><span id="amStatus" class="status"></span><button class="btn" id="amGo" type="button">Map with Claude</button></div>
          </div>
        </details>
        <div class="row split">
          <span id="saveStatus" class="status"></span>""")
desk = rep(desk, """              <input type="radio" name="len" id="lenDet" value="detailed"><label for="lenDet">Detailed</label>
            </span>""", """              <input type="radio" name="len" id="lenDet" value="detailed"><label for="lenDet">Detailed</label>
            </span>
            <input type="number" id="lenWords" min="30" max="1500" step="10" placeholder="or words" style="width:110px;grid-column:2" aria-label="Or an exact word count">""")
body = rep(P('views.html'), '{{DESK}}', desk)

# ---------------- JS ----------------
A = seg(462, 469)
B = seg(470, 570)
C = seg(628, 650)
Dg = seg(652, 872)
Dg = rep(Dg, 'S.currentId = null; S.templateId = null; S.isExample = false; fillEditor({}); renderLibrary(); A.title.focus(); setStatus("#saveStatus", "");',
         'S.currentId = null; S.templateId = null; S.isExample = false; fillEditor({ course: curCourse()?.name || "" }); renderLibrary(); A.title.focus(); setStatus("#saveStatus", "");')
Dg = rep(Dg, 'notes: $("#aNotes"), late: $("#aLate") };', 'notes: $("#aNotes"), late: $("#aLate"), level: $("#aLevel"), subject: $("#aSubject") };')
Dg = rep(Dg, '  A.late.value = a.latePerDay != null ? a.latePerDay : "";', '  A.late.value = a.latePerDay != null ? a.latePerDay : ""; A.level.value = a.level || ""; A.subject.value = a.subject || "";')
Dg = rep(Dg, '  renderDetect(a.level, a.subject);\n  updateDirCount(); onRubricChange();', '  renderDetect("", "");\n  updateDirCount(); onRubricChange();')
Dg = rep(Dg, "    level: saved?.level || \"\", subject: saved?.subject || \"\"", "    level: A.level.value.trim().slice(0, 120), subject: A.subject.value.trim().slice(0, 200)")
Dg = rep(Dg, '  if (!a.directions){ setStatus("#saveStatus", "Add the directions before saving.", "err"); A.directions.focus(); return; }', '  if (!a.directions){ setStatus("#saveStatus", "Add the directions before saving.", "err"); A.directions.focus(); return; }\n  if (!a.course){ setStatus("#saveStatus", "Fill in the course. Every assignment needs one.", "err"); A.course.focus(); return; }')
Fr = seg(952, 1125)
Fr = rep(Fr, r'''if (!$("#sName").value.trim()){ const m = f.name.match(/^([A-Z][a-z]+)[\s_-]/); if (m) $("#sName").value = m[1]; }''',
         r'''if (!$("#sName").value.trim()){ const rm = rosterMatch(f.name); const m = f.name.match(/^([A-Z][a-z]+)[\s_-]/); if (rm) $("#sName").value = rm; else if (m) $("#sName").value = m[1]; }''')
G = seg(1127, 1599)
G = rep(G, 'function buildPrompt(a, student, text, sub, openings){', 'function buildPrompt(a, student, text, sub, openings, ctx){\n  ctx = ctx || {};')
G = rep(G, '=== STUDENT ===\nFirst name: ${student || "(not given)"}', '${whoBlock(student, ctx)}')
G = rep(G, '"Advanced psychopharmacology".\n2. Check', '"Advanced psychopharmacology".${st.level !== "auto" && LEVELS[st.level] ? " The professor has set the education level for this work as " + LEVELS[st.level] + ". Use that level, and add the program track if it is evident." : ""}${a.level ? " The professor has set the level for this assignment as \\"" + a.level + "\\". Report exactly that as the level." : ""}${a.subject ? " The professor has set the subject as \\"" + a.subject + "\\". Report exactly that as the subject." : ""}\n2. Check')
G = rep(G, 'address it kindly but clearly as a growth area.\n${sig ?', 'address it kindly but clearly as a growth area.${extraRules(ctx)}\n${sig ?')
G = rep(G, 'const a = currentAssignment(); const text = sText.value.trim(); const student = $("#sName").value.trim();\n  if (!a.directions)',
        'const a = currentAssignment(); const text = sText.value.trim(); const student = $("#sName").value.trim(); const ctx = deskCtx(student);\n  if (!a.directions)')
G = rep(G, 'const ctx = deskCtx(student);\n  if (!a.directions)', 'const ctx = deskCtx(student);\n  if (!a.course){ const cc = curCourse(); if (cc){ A.course.value = cc.name; a.course = cc.name; } else { setStatus("#genStatus", "Fill in the course for this assignment first. Every assignment needs one.", "err"); A.course.focus(); return; } }\n  if (!a.directions)')
G = rep(G, 'if (S.currentId && (res.level || res.subject)){', 'if (false){')
G = rep(G, 'const focus = FOCUS.filter(f => (st.focus || []).includes(f[0])).map(f => f[2]);', 'const focus = allFocus().filter(f => (st.focus || []).includes(f[0])).map(f => f[2]);')
G = rep(G, 'Length: ${LEN[st.length] || LEN.brief}.', 'Length: ${st.words ? "about " + st.words + " words, in short paragraphs" : (LEN[st.length] || LEN.brief)}.')
G = rep(G, ', em dashes, or more than one exclamation point.${openings', ', ${punctRule()}.${openings')
G = rep(G, 'recentOpenings(a.title || "Untitled", keep?.id))', 'recentOpenings(a.title || "Untitled", keep?.id), ctx)')
G = rep(G, 'assignmentTitle: a.title || "Untitled", course: a.course || "",', 'assignmentTitle: a.title || "Untitled", course: a.course || curCourse()?.name || "", courseId: curCourse()?.id || "", group: !!ctx.group, members: ctx.members || "",')
G = rep(G, 'const ERR = {\n', 'const ERR = {\n  no_claude: "Open this page inside Claude to use this.",\n')

js = '(() => {\n"use strict";\n' + '\n'.join([A, P('new_a.js'), B, P('new_b.js'), C, Dg, P('new_c.js'), Fr, G,
     P('new_d1.js'), P('new_d1b.js'), P('new_d2.js'), P('new_d3.js'), P('new_d4.js'), P('new_d5.js'), P('new_d6.js'), P('new_d7.js'), P('new_d8.js'), P('new_d9.js'), P('new_d10.js'), P('new_e.js')]) + '\n})();\n'

html = '''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Faculty - toolbox</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Literata:opsz,wght@7..72,400;7..72,600&family=Public+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@500&display=swap">
<style>
html{box-sizing:border-box}body{margin:0;padding:0}img{max-width:100%}
''' + css + '''
</style>
</head>
<body>
''' + body + '''
<script>
''' + js + '''</script>
</body>
</html>
'''
(R / 'index.html').write_text(html)
(R / 'app.js').write_text(js)
print('built', len(html), 'bytes;', html.count('\n'), 'lines')
