import json, pathlib, subprocess, time, os, sys
from playwright.sync_api import sync_playwright
NM = pathlib.Path('/home/claude/ft/libs/node_modules'); B = 'http://127.0.0.1:4020'
LOCAL = {'pdf.min.js': NM/'pdfjs-dist/build/pdf.min.js','pdf.worker.min.js': NM/'pdfjs-dist/build/pdf.worker.min.js','mammoth.browser.min.js': NM/'mammoth/mammoth.browser.min.js','xlsx.full.min.js': NM/'xlsx/dist/xlsx.full.min.js','index.umd.js': NM/'docx/build/index.umd.js','jspdf.umd.min.js': NM/'jspdf/dist/jspdf.umd.min.js','jspdf.plugin.autotable.min.js': NM/'jspdf-autotable/dist/jspdf.plugin.autotable.min.js'}
res = []; errs = []
def ok(n, c, x=''): res.append((n, bool(c))); print(('PASS ' if c else 'FAIL ') + n + ((' :: ' + str(x)) if x and not c else ''))
def route(r):
    u = r.request.url
    if u.startswith(B): return r.continue_()
    for k, p in LOCAL.items():
        if u.endswith('/' + k): return r.fulfill(status=200, content_type='application/javascript', body=p.read_bytes())
    return r.abort()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def ctx():
        c = b.new_context(viewport={'width': 1300, 'height': 900}, accept_downloads=True); p = c.new_page(); p.route('**/*', route)
        p.on('pageerror', lambda e: errs.append(str(e))); p.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'net::' not in m.text and 'Failed to load resource' not in m.text else None); return c, p
    c1, p = ctx()
    p.goto(B + '/'); ok('signed-out goes to login', p.url.endswith('/login'), p.url)
    r = p.request.get(B + '/api/docs'); ok('api blocked when signed out', r.status == 401, r.status)
    p.fill('#email', 'admin@test.edu'); p.fill('#password', 'wrong-password'); p.click('button[type=submit]'); p.wait_for_function("document.querySelector('#msg').textContent.length>0"); ok('bad password refused', 'do not match' in p.inner_text('#msg'))
    p.fill('#password', 'Admin-pass-12345'); p.click('button[type=submit]'); p.wait_for_url(B + '/'); p.wait_for_function("document.querySelector('#libMode').textContent.includes('Saved privately')", timeout=15000)
    ok('admin sees app + links', 'People' in p.inner_text('header.top') and 'Sign out' in p.inner_text('header.top') and p.inner_text('header.top h1') == 'Faculty toolbox')
    ok('no AI yet: banner points to setup', p.is_visible('#noClaude') and 'AI setup' in p.inner_text('#noClaude'), p.inner_text('#noClaude'))
    p.goto(B + '/ai-setup'); p.wait_for_selector('#site:not([hidden])'); ok('nothing connected at first', 'No AI is connected' in p.inner_text('#now'))
    p.fill('#site .key', 'sk-ant-bad-key-000000000000000000'); p.click('#site button[type=submit]'); p.wait_for_function("document.querySelector('#site .msg').textContent.includes('Nothing was saved')"); ok('bad key is refused, not saved', 'did not accept the key' in p.inner_text('#site .msg'))
    p.fill('#site .key', 'sk-ant-site-key-0000000000000000AAAA'); p.click('#site button[type=submit]'); p.wait_for_function("document.querySelector('#site .msg').textContent.includes('Saved')")
    ok('site key saved, only the end shown', 'the site key ending in AAAA' in p.inner_text('#now') and 'sk-ant-site' not in p.content(), p.inner_text('#now'))
    p.goto(B + '/'); p.wait_for_function("document.querySelector('#libMode').textContent.includes('Saved privately')", timeout=15000); ok('ai available after setup', not p.is_visible('#noClaude'))
    p.goto(B + '/admin'); p.fill('#name', 'Pat Teacher'); p.fill('#email', 'Pat@Test.edu'); p.click('#gen'); pw1 = p.input_value('#pw'); p.click('#add button[type=submit]'); p.wait_for_function("document.querySelector('#msg').textContent.includes('Added')")
    ok('user added and listed', 'pat@test.edu' in p.inner_text('#rows') and len(pw1) == 14, p.inner_text('#rows'))
    p.fill('#email', 'x@test.edu'); p.fill('#pw', 'short'); p.evaluate("document.querySelector('#pw').removeAttribute('minlength')"); p.click('#add button[type=submit]'); p.wait_for_function("document.querySelector('#msg').textContent.includes('10')"); ok('weak password refused', True)
    # second person
    c2, q = ctx(); q.goto(B + '/login'); q.fill('#email', 'pat@test.edu'); q.fill('#password', pw1); q.click('button[type=submit]'); q.wait_for_url('**/account?first=1')
    q.goto(B + '/'); ok('must change password first', '/account' in q.url, q.url)
    q.fill('#cur', pw1); q.fill('#nx', 'Pats-new-pass-99'); q.fill('#nx2', 'Pats-new-pass-99'); q.click('button[type=submit]'); q.wait_for_url(B + '/'); q.wait_for_function("document.querySelector('#libMode').textContent.includes('Saved privately')", timeout=15000)
    ok('regular user has no People link', 'People' not in q.inner_text('header.top'))
    ok('regular user blocked from admin api', q.request.get(B + '/api/admin/users').status == 403)
    q.goto(B + '/admin'); ok('regular user bounced from admin page', q.url == B + '/', q.url)
    # write a message with streaming
    q.goto(B + '/#feedback'); q.wait_for_function("document.querySelector('#libMode').textContent.includes('Saved privately')", timeout=15000); q.click('[data-tabs=fb] [data-sub=build]'); q.wait_for_timeout(300)
    q.click('#mbGo'); q.wait_for_function("document.querySelector('#mbStatus').textContent.includes('Written and saved')", timeout=20000)
    ok('streamed message shown', 'streamed test message' in q.input_value('#mbOut textarea'), q.input_value('#mbOut textarea')[:80])
    last = json.loads(open('/tmp/mockai.last').read()); ok('server used its own key + model', last['key'] == 'sk-ant-site-key-0000000000000000AAAA' and last['model'] == 'claude-sonnet-5-5' and last['who'] == 'claude', last)
    ok('regular user cannot set the site key', q.request.put(B + '/api/ai/site', data=json.dumps({'provider': 'claude', 'key': 'sk-ant-xxxxxxxxxxxxxxxxxxxxxxxxxxx'}), headers={'Content-Type': 'application/json', 'X-Requested-With': 'ft'}).status == 403)
    q.goto(B + '/ai-setup'); q.wait_for_selector('#own .prov option', state='attached'); ok('regular user sees no site form', not q.is_visible('#site'))
    q.select_option('#own .prov', 'openai'); ok('chatgpt default model offered', q.input_value('#own .model') == 'gpt-6.2-sol', q.input_value('#own .model'))
    q.fill('#own .key', 'sk-proj-pats-own-key-00000000000ZZZZ'); q.click('#own button[type=submit]'); q.wait_for_function("document.querySelector('#own .msg').textContent.includes('Saved')")
    ok('own key shown as in use', 'ChatGPT' in q.inner_text('#now') and 'your own key ending in ZZZZ' in q.inner_text('#now'), q.inner_text('#now'))
    q.goto(B + '/#feedback'); q.wait_for_function("document.querySelector('#libMode').textContent.includes('Saved privately')", timeout=15000); q.click('[data-tabs=fb] [data-sub=build]'); q.wait_for_timeout(300)
    q.click('#mbGo'); q.wait_for_function("document.querySelector('#mbOut textarea').value.includes('ChatGPT')", timeout=20000); q.wait_for_function("document.querySelector('#mbStatus').textContent.includes('Written and saved')", timeout=20000)
    last = json.loads(open('/tmp/mockai.last').read()); ok('chatgpt used with the person\'s own key', last['who'] == 'openai' and last['key'].endswith('ZZZZ') and last['model'] == 'gpt-6.2-sol', last)
    js = q.evaluate("(async()=>{const s=await window.claude.use('sample'); return await s.json('Extract the grading rubric below as data.');})()"); ok('json replies parsed', js == [{'criterion': 'Accuracy', 'points': 10, 'description': ''}], js)
    q.reload(); q.wait_for_function("document.querySelector('#libMode').textContent.includes('Saved privately')", timeout=15000); q.click('[data-tabs=fb] [data-sub=build]'); q.wait_for_timeout(400)
    ok('saved work survives reload', '2' in q.inner_text('#mbSavedCount') and 'Using what you chose' in q.inner_text('#mbMem'), q.inner_text('#mbSavedCount'))
    with q.expect_download() as d: q.click('#mbLogDl')
    ok('download works', d.value.suggested_filename.endswith('.xlsx'), d.value.suggested_filename)
    docs_admin = p.request.get(B + '/api/docs').json()['docs']; docs_pat = q.request.get(B + '/api/docs').json()['docs']
    ok('each person sees only their own work', not any(d.get('type') == 'built' for d in docs_admin) and any(d.get('type') == 'built' for d in docs_pat), [len(docs_admin), len(docs_pat)])
    ok('write without header refused', q.request.put(B + '/api/docs/zz', data=json.dumps({'kind': 'x'}), headers={'Content-Type': 'application/json'}).status == 400)
    # admin turns Pat off
    p.goto(B + '/admin'); p.wait_for_selector('#rows tr'); p.click('#rows tr:has-text("pat@test.edu") >> text=Turn off'); p.wait_for_function("document.querySelector('#rows').textContent.includes('turned off')")
    ok('turned-off user is locked out', q.request.get(B + '/api/docs').status == 401)
    q.goto(B + '/'); ok('turned-off user sent to login', q.url.endswith('/login'))
    p.goto(B + '/'); p.wait_for_selector('header.top a:has-text("Sign out")'); p.click('header.top a:has-text("Sign out")'); p.wait_for_url('**/login'); p.goto(B + '/'); ok('sign out works', p.url.endswith('/login'))
    p.set_viewport_size({'width': 390, 'height': 800}); ok('login fits a phone', p.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'))
    b.close()
print('ERRORS', errs); print('FAILED', [n for n, c in res if not c])
