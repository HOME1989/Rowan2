// Faculty toolbox server: sign-in, private saved work per person, and a safe pass-through to Claude.
const express = require("express"); const path = require("path"); const fs = require("fs"); const crypto = require("crypto"); const bcrypt = require("bcryptjs");
const store = require("./store")();
const ROOT = path.join(__dirname, "..");
const fileCfg = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "config", "app.config.json"), "utf8")); } catch { return {}; } })();
const env = process.env;
const CFG = {
  appName: env.APP_NAME || fileCfg.appName || "Faculty toolbox",
  tagline: fileCfg.tagline || "",
  model: env.AI_MODEL || fileCfg.aiModel || "claude-sonnet-5-5",
  maxTokens: Math.round((Number(env.AI_MAX_WORDS) || Number(fileCfg.aiMaxWords) || 3000) * 1.6),
  perDay: Number(env.AI_REQUESTS_PER_USER_PER_DAY) || Number(fileCfg.aiRequestsPerUserPerDay) || 300,
  days: Number(fileCfg.stayLoggedInDays) || 14,
  endings: (fileCfg.allowedEmailEndings || []).map(s => String(s).toLowerCase().trim()).filter(Boolean),
  help: fileCfg.helpContact || ""
};
const PROD = !!(env.RAILWAY_ENVIRONMENT || env.NODE_ENV === "production");
let SECRET = env.SESSION_SECRET;
if (!SECRET){ SECRET = crypto.randomBytes(32).toString("hex"); console.warn("SESSION_SECRET is not set. Everyone is signed out each time the app restarts."); }
const API_BASE = env.ANTHROPIC_BASE_URL || "https://api.anthropic.com";

const app = express(); app.disable("x-powered-by"); app.set("trust proxy", 1);
app.use((req, res, next) => { res.set({ "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin", "Cache-Control": "no-store" }); if (PROD) res.set("Strict-Transport-Security", "max-age=31536000"); next(); });
app.use(express.json({ limit: "30mb" }));

/* ---- sessions: a signed cookie, nothing stored on the server ---- */
const sign = (s) => crypto.createHmac("sha256", SECRET).update(s).digest("base64url");
function setSession(res, uid){ const body = Buffer.from(JSON.stringify({ u: uid, e: Date.now() + CFG.days * 864e5 })).toString("base64url"); res.cookie("ft", body + "." + sign(body), { httpOnly: true, sameSite: "lax", secure: PROD, maxAge: CFG.days * 864e5, path: "/" }); }
function readSession(req){
  const m = /(?:^|;\s*)ft=([^;]+)/.exec(req.headers.cookie || ""); if (!m) return null; const [body, sig] = m[1].split(".");
  if (!body || !sig) return null; const good = sign(body); if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try { const s = JSON.parse(Buffer.from(body, "base64url").toString()); return s.e > Date.now() ? s.u : null; } catch { return null; }
}
const wrap = (fn) => (req, res) => fn(req, res).catch(e => { console.error(e); if (!res.headersSent) res.status(500).json({ error: "Something went wrong on the server." }); else res.end(); });
async function who(req){ const uid = readSession(req); if (!uid) return null; const u = await store.userById(uid); return u && u.active !== false ? u : null; }
const needUser = (fn) => wrap(async (req, res) => { const u = await who(req); if (!u) return res.status(401).json({ error: "Please sign in." }); if (req.method !== "GET" && req.get("X-Requested-With") !== "ft") return res.status(400).json({ error: "Bad request." }); req.user = u; return fn(req, res); });
const needAdmin = (fn) => needUser(async (req, res) => req.user.role === "admin" ? fn(req, res) : res.status(403).json({ error: "Only an admin can do this." }));
const pub = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, active: u.active !== false, mustChange: !!u.must_change, lastLogin: u.last_login || null, createdAt: u.created_at });
const normEmail = (e) => String(e || "").trim().toLowerCase();
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && (!CFG.endings.length || CFG.endings.some(x => e.endsWith(x)));
const passProblem = (p) => typeof p !== "string" || p.length < 10 ? "Use a password with at least 10 characters." : p.length > 200 ? "That password is too long." : null;

/* ---- sign in ---- */
const tries = new Map();
app.post("/api/login", wrap(async (req, res) => {
  const email = normEmail(req.body?.email); const key = req.ip + "|" + email; const t = tries.get(key) || { n: 0, at: 0 };
  if (t.n >= 8 && Date.now() - t.at < 15 * 60e3) return res.status(429).json({ error: "Too many tries. Wait 15 minutes and try again." });
  const u = await store.userByEmail(email);
  const ok = !!u && u.active !== false && await bcrypt.compare(String(req.body?.password || ""), u.pass_hash);
  if (!ok){ tries.set(key, { n: (Date.now() - t.at < 15 * 60e3 ? t.n : 0) + 1, at: Date.now() }); return res.status(401).json({ error: "That email and password do not match." }); }
  tries.delete(key); await store.updateUser(u.id, { last_login: new Date().toISOString() }); setSession(res, u.id); res.json({ ok: true, mustChange: !!u.must_change });
}));
app.post("/api/logout", (req, res) => { res.clearCookie("ft", { path: "/" }); res.json({ ok: true }); });
app.get("/api/me", wrap(async (req, res) => { const u = await who(req); if (!u) return res.status(401).json({ error: "Please sign in." }); res.json({ user: pub(u), app: { name: CFG.appName, tagline: CFG.tagline, help: CFG.help, ai: !!(await aiFor(u)), storage: store.kind } }); }));
app.post("/api/password", needUser(async (req, res) => {
  if (!await bcrypt.compare(String(req.body?.current || ""), req.user.pass_hash)) return res.status(400).json({ error: "Your current password is not right." });
  const bad = passProblem(req.body?.next); if (bad) return res.status(400).json({ error: bad });
  await store.updateUser(req.user.id, { pass_hash: await bcrypt.hash(req.body.next, 11), must_change: false }); res.json({ ok: true });
}));

/* ---- each person's saved work ---- */
const idOk = (id) => /^[A-Za-z0-9_.:-]{1,120}$/.test(id);
app.get("/api/docs", needUser(async (req, res) => res.json({ docs: await store.listDocs(req.user.id) })));
app.put("/api/docs/:id", needUser(async (req, res) => { if (!idOk(req.params.id) || !req.body || typeof req.body !== "object") return res.status(400).json({ error: "Bad document." }); await store.putDoc(req.user.id, req.params.id, { ...req.body, id: req.params.id }); res.json({ ok: true }); }));
app.patch("/api/docs/:id", needUser(async (req, res) => { if (!idOk(req.params.id)) return res.status(400).json({ error: "Bad document." }); const cur = await store.getDoc(req.user.id, req.params.id); if (!cur) return res.status(404).json({ error: "Not found." }); await store.putDoc(req.user.id, req.params.id, { ...cur, ...req.body, id: req.params.id }); res.json({ ok: true }); }));
app.delete("/api/docs/:id", needUser(async (req, res) => { if (!idOk(req.params.id)) return res.status(400).json({ error: "Bad document." }); await store.deleteDoc(req.user.id, req.params.id); res.json({ ok: true }); }));

/* ---- AI: Claude or ChatGPT. Keys stay on the server, locked with SESSION_SECRET. ---- */
const PROVIDERS = {
  claude: { label: "Claude (Anthropic)", model: fileCfg.aiModel || "claude-sonnet-5-5", base: env.ANTHROPIC_BASE_URL || "https://api.anthropic.com", keyHint: "sk-ant-", site: "console.anthropic.com" },
  openai: { label: "ChatGPT (OpenAI)", model: fileCfg.openaiModel || "gpt-6.2-sol", base: env.OPENAI_BASE_URL || "https://api.openai.com", keyHint: "sk-", site: "platform.openai.com" }
};
const encKey = crypto.createHash("sha256").update("ai-keys|" + SECRET).digest();
const lock = (t) => { const iv = crypto.randomBytes(12); const c = crypto.createCipheriv("aes-256-gcm", encKey, iv); const e = Buffer.concat([c.update(t, "utf8"), c.final()]); return [iv, c.getAuthTag(), e].map(x => x.toString("base64url")).join("."); };
const unlock = (s) => { try { const [iv, tag, e] = String(s).split(".").map(x => Buffer.from(x, "base64url")); const d = crypto.createDecipheriv("aes-256-gcm", encKey, iv); d.setAuthTag(tag); return Buffer.concat([d.update(e), d.final()]).toString("utf8"); } catch { return null; } };
const fromSaved = (v, scope) => { if (!v || !PROVIDERS[v.provider]) return null; const key = unlock(v.key); return key ? { provider: v.provider, model: v.model || PROVIDERS[v.provider].model, key, scope } : null; };
async function siteAi(){
  const s = fromSaved(await store.getSetting("ai:site"), "site"); if (s) return s;
  if (env.ANTHROPIC_API_KEY) return { provider: "claude", model: CFG.model, key: env.ANTHROPIC_API_KEY, scope: "railway" };
  if (env.OPENAI_API_KEY) return { provider: "openai", model: env.OPENAI_MODEL || PROVIDERS.openai.model, key: env.OPENAI_API_KEY, scope: "railway" };
  return null;
}
const aiFor = async (u) => fromSaved(await store.getSetting("ai:user:" + u.id), "own") || await siteAi();
const showAi = (a) => a ? { provider: a.provider, label: PROVIDERS[a.provider].label, model: a.model, keyEnd: a.key.slice(-4), scope: a.scope } : null;

function aiRequest(ai, prompt, images, signal, maxTokens){
  if (ai.provider === "openai"){
    const content = [{ type: "text", text: prompt }];
    for (const im of images) if (/^image\//.test(im.media_type)) content.push({ type: "image_url", image_url: { url: `data:${im.media_type};base64,${im.data}` } });
    return fetch(PROVIDERS.openai.base + "/v1/chat/completions", { method: "POST", signal, headers: { "content-type": "application/json", authorization: "Bearer " + ai.key },
      body: JSON.stringify({ model: ai.model, stream: true, max_completion_tokens: maxTokens, messages: [{ role: "user", content }] }) });
  }
  const content = [];
  for (const im of images){
    if (im.media_type === "application/pdf") content.push({ type: "document", source: { type: "base64", media_type: im.media_type, data: im.data } });
    else if (/^image\/(png|jpeg|gif|webp)$/.test(im.media_type)) content.push({ type: "image", source: { type: "base64", media_type: im.media_type, data: im.data } });
  }
  content.push({ type: "text", text: prompt });
  return fetch(PROVIDERS.claude.base + "/v1/messages", { method: "POST", signal, headers: { "content-type": "application/json", "x-api-key": ai.key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: ai.model, max_tokens: maxTokens, stream: true, messages: [{ role: "user", content }] }) });
}
const deltaOf = (ai, ev) => ai.provider === "openai" ? (ev.choices?.[0]?.delta?.content || "") : (ev.type === "content_block_delta" && ev.delta?.type === "text_delta" ? ev.delta.text : "");
async function* aiText(ai, up){
  const dec = new TextDecoder(); let buf = "";
  for await (const chunk of up.body){
    buf += dec.decode(chunk, { stream: true }); let i;
    while ((i = buf.indexOf("\n")) >= 0){
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line.startsWith("data:") || line.includes("[DONE]")) continue;
      try { const t = deltaOf(ai, JSON.parse(line.slice(5))); if (t) yield t; } catch {}
    }
  }
}
const aiProblem = (ai, status) => { const who = PROVIDERS[ai.provider].label; const where = ai.scope === "own" ? "Check your key on the AI setup page." : "An admin should check the key on the AI setup page.";
  return status === 401 || status === 403 ? `${who} did not accept the key. ${where}` : status === 404 || status === 400 ? `${who} did not accept the request. The model name "${ai.model}" may be wrong. ${where}` : status === 429 || status === 529 ? `${who} is busy, or the account is out of credit. Try again in a minute.` : `${who} returned an error (${status}).`; };
const cleanImages = (list) => (Array.isArray(list) ? list.slice(0, 8) : []).filter(im => im && typeof im.data === "string" && typeof im.media_type === "string");

app.post("/api/sample", needUser(async (req, res) => {
  const ai = await aiFor(req.user);
  if (!ai) return res.status(503).json({ error: "AI is not set up yet. Open AI setup at the top of the page and add a key.", code: "sampling_disabled" });
  const prompt = String(req.body?.prompt || ""); if (!prompt.trim() || prompt.length > 600000) return res.status(400).json({ error: "The request was empty or too long." });
  if (ai.scope !== "own"){ const n = await store.bumpUsage(req.user.id, new Date().toISOString().slice(0, 10)); if (n > CFG.perDay) return res.status(429).json({ error: `You reached today's limit of ${CFG.perDay} AI requests. It resets tomorrow.`, code: "rate_limited" }); }
  const ctl = new AbortController(); res.on("close", () => ctl.abort());
  let up;
  try { up = await aiRequest(ai, prompt, cleanImages(req.body?.images), ctl.signal, CFG.maxTokens); }
  catch (e){ if (ctl.signal.aborted) return; console.error("AI request failed", e.message); return res.status(502).json({ error: "Could not reach the AI service. Try again in a minute." }); }
  if (!up.ok){ const t = await up.text().catch(() => ""); console.error("AI error", ai.provider, up.status, t.slice(0, 400)); return res.status(502).json({ error: aiProblem(ai, up.status) }); }
  res.status(200).set({ "Content-Type": "text/plain; charset=utf-8", "X-Accel-Buffering": "no" });
  try { for await (const t of aiText(ai, up)) res.write(t); } catch (e){ if (!ctl.signal.aborted) console.error("AI stream stopped", e.message); }
  res.end();
}));

/* ---- AI setup: each person can use their own key; an admin sets the key everyone shares ---- */
app.get("/api/ai", needUser(async (req, res) => res.json({
  providers: Object.entries(PROVIDERS).map(([id, p]) => ({ id, label: p.label, model: p.model, keyHint: p.keyHint, site: p.site })),
  own: showAi(fromSaved(await store.getSetting("ai:user:" + req.user.id), "own")), site: showAi(await siteAi()), admin: req.user.role === "admin", perDay: CFG.perDay })));
async function readAiBody(req, res, current){
  const provider = req.body?.provider; if (!PROVIDERS[provider]){ res.status(400).json({ error: "Pick Claude or ChatGPT." }); return null; }
  let key = String(req.body?.key || "").trim(); if (!key && current && current.provider === provider) key = current.key;
  if (key.length < 20 || key.length > 400 || /\s/.test(key)){ res.status(400).json({ error: "Paste the whole key. It is one long word with no spaces." }); return null; }
  const model = String(req.body?.model || "").trim().slice(0, 80) || PROVIDERS[provider].model;
  if (!/^[A-Za-z0-9._:-]+$/.test(model)){ res.status(400).json({ error: "The model name can only have letters, numbers, dots, and dashes." }); return null; }
  return { provider, model, key };
}
async function tryAi(ai){
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30000);
  try { const up = await aiRequest({ ...ai, scope: "own" }, "Reply with the single word: ready", [], ctl.signal, 2000); if (!up.ok){ console.error("AI test", ai.provider, up.status, (await up.text().catch(() => "")).slice(0, 300)); return aiProblem({ ...ai, scope: "own" }, up.status); } let out = ""; for await (const x of aiText(ai, up)) out += x; return out.trim() ? null : "The AI answered with nothing. Try a different model name."; }
  catch { return "Could not reach the AI service."; } finally { clearTimeout(t); }
}
const saveAi = (scopeKey, adminOnly) => needUser(async (req, res) => {
  if (adminOnly && req.user.role !== "admin") return res.status(403).json({ error: "Only an admin can do this." });
  const k = scopeKey(req); const cur = fromSaved(await store.getSetting(k), "x");
  if (req.method === "DELETE"){ await store.setSetting(k, null); return res.json({ ok: true }); }
  const ai = await readAiBody(req, res, cur); if (!ai) return;
  const bad = await tryAi(ai); if (bad) return res.status(400).json({ error: bad + " Nothing was saved." });
  await store.setSetting(k, { provider: ai.provider, model: ai.model, key: lock(ai.key) }); res.json({ ok: true });
});
app.put("/api/ai/own", saveAi((req) => "ai:user:" + req.user.id)); app.delete("/api/ai/own", saveAi((req) => "ai:user:" + req.user.id));
app.put("/api/ai/site", saveAi(() => "ai:site", true)); app.delete("/api/ai/site", saveAi(() => "ai:site", true));

/* ---- admin: people ---- */
app.get("/api/admin/users", needAdmin(async (req, res) => res.json({ users: (await store.listUsers()).map(pub), endings: CFG.endings })));
app.post("/api/admin/users", needAdmin(async (req, res) => {
  const email = normEmail(req.body?.email); if (!emailOk(email)) return res.status(400).json({ error: CFG.endings.length ? "Use an email that ends in " + CFG.endings.join(" or ") + "." : "That email does not look right." });
  if (await store.userByEmail(email)) return res.status(400).json({ error: "That person already has an account." });
  const bad = passProblem(req.body?.password); if (bad) return res.status(400).json({ error: bad });
  const u = await store.createUser({ email, name: String(req.body?.name || "").slice(0, 100), role: req.body?.role === "admin" ? "admin" : "user", pass_hash: await bcrypt.hash(req.body.password, 11), must_change: true });
  res.json({ user: pub(u) });
}));
app.patch("/api/admin/users/:id", needAdmin(async (req, res) => {
  const u = await store.userById(req.params.id); if (!u) return res.status(404).json({ error: "Not found." }); const p = {};
  if (typeof req.body?.name === "string") p.name = req.body.name.slice(0, 100);
  if (req.body?.role === "admin" || req.body?.role === "user") p.role = req.body.role;
  if (typeof req.body?.active === "boolean") p.active = req.body.active;
  if (req.body?.password != null){ const bad = passProblem(req.body.password); if (bad) return res.status(400).json({ error: bad }); p.pass_hash = await bcrypt.hash(req.body.password, 11); p.must_change = true; }
  if (u.id === req.user.id && (p.role === "user" || p.active === false)) return res.status(400).json({ error: "You cannot remove your own admin access. Ask another admin." });
  res.json({ user: pub(await store.updateUser(u.id, p)) });
}));
app.delete("/api/admin/users/:id", needAdmin(async (req, res) => { if (req.params.id === req.user.id) return res.status(400).json({ error: "You cannot delete your own account." }); await store.deleteUser(req.params.id); res.json({ ok: true }); }));

/* ---- pages ---- */
app.get("/healthz", (req, res) => res.json({ ok: true }));
const page = (f) => (req, res) => res.sendFile(path.join(ROOT, "public", f));
app.get("/login", page("login.html"));
app.get("/runtime.js", page("runtime.js")); app.get("/shell.css", page("shell.css"));
app.get("/admin", wrap(async (req, res) => { const u = await who(req); if (!u) return res.redirect("/login"); if (u.role !== "admin") return res.redirect("/"); res.sendFile(path.join(ROOT, "public", "admin.html")); }));
app.get("/ai-setup", wrap(async (req, res) => (await who(req)) ? res.sendFile(path.join(ROOT, "public", "ai.html")) : res.redirect("/login")));
app.get("/account", wrap(async (req, res) => (await who(req)) ? res.sendFile(path.join(ROOT, "public", "account.html")) : res.redirect("/login")));
app.get("/", wrap(async (req, res) => { const u = await who(req); if (!u) return res.redirect("/login"); if (u.must_change) return res.redirect("/account?first=1"); res.sendFile(path.join(ROOT, "public", "index.html")); }));
app.use((req, res) => res.status(404).send("Not found"));

(async () => {
  await store.init();
  const email = normEmail(env.ADMIN_EMAIL); const pw = env.ADMIN_PASSWORD;
  if (email && pw){
    const u = await store.userByEmail(email);
    if (!u){ await store.createUser({ email, name: "Admin", role: "admin", pass_hash: await bcrypt.hash(pw, 11), must_change: false }); console.log("Created the first admin: " + email); }
    else if (env.ADMIN_RESET === "yes"){ await store.updateUser(u.id, { pass_hash: await bcrypt.hash(pw, 11), role: "admin", active: true, must_change: false }); console.log("Reset the admin password for " + email + ". Now remove ADMIN_RESET."); }
  } else if (!(await store.listUsers()).length) console.warn("No users yet. Set ADMIN_EMAIL and ADMIN_PASSWORD, then restart.");
  if (PROD && store.kind === "file") console.warn("No DATABASE_URL. Saved work is kept in a file and will be lost when the app is rebuilt. Add a Postgres database.");
  const port = Number(env.PORT) || 3000; app.listen(port, "0.0.0.0", () => console.log(`${CFG.appName} is running on port ${port} (${store.kind} storage, model ${CFG.model})`));
})().catch(e => { console.error("Could not start:", e); process.exit(1); });
