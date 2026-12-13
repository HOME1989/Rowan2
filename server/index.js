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
app.get("/api/me", wrap(async (req, res) => { const u = await who(req); if (!u) return res.status(401).json({ error: "Please sign in." }); res.json({ user: pub(u), app: { name: CFG.appName, tagline: CFG.tagline, help: CFG.help, ai: !!env.ANTHROPIC_API_KEY, storage: store.kind } }); }));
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

/* ---- Claude: the key stays on the server ---- */
app.post("/api/sample", needUser(async (req, res) => {
  if (!env.ANTHROPIC_API_KEY) return res.status(503).json({ error: "AI is not set up yet. An admin needs to add ANTHROPIC_API_KEY in Railway.", code: "sampling_disabled" });
  const prompt = String(req.body?.prompt || ""); if (!prompt.trim() || prompt.length > 600000) return res.status(400).json({ error: "The request was empty or too long." });
  const n = await store.bumpUsage(req.user.id, new Date().toISOString().slice(0, 10));
  if (n > CFG.perDay) return res.status(429).json({ error: `You reached today's limit of ${CFG.perDay} AI requests. It resets tomorrow.`, code: "rate_limited" });
  const content = [];
  for (const im of (Array.isArray(req.body?.images) ? req.body.images.slice(0, 8) : [])){
    if (!im || typeof im.data !== "string") continue;
    if (im.media_type === "application/pdf") content.push({ type: "document", source: { type: "base64", media_type: im.media_type, data: im.data } });
    else if (/^image\/(png|jpeg|gif|webp)$/.test(im.media_type)) content.push({ type: "image", source: { type: "base64", media_type: im.media_type, data: im.data } });
  }
  content.push({ type: "text", text: prompt });
  const ctl = new AbortController(); res.on("close", () => ctl.abort());
  let up;
  try {
    up = await fetch(API_BASE + "/v1/messages", { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: CFG.model, max_tokens: CFG.maxTokens, stream: true, messages: [{ role: "user", content }] }) });
  } catch (e){ if (ctl.signal.aborted) return; console.error("AI request failed", e.message); return res.status(502).json({ error: "Could not reach the AI service. Try again in a minute." }); }
  if (!up.ok){ const t = await up.text().catch(() => ""); console.error("AI error", up.status, t.slice(0, 500)); return res.status(502).json({ error: up.status === 401 ? "The AI key was not accepted. An admin should check ANTHROPIC_API_KEY in Railway." : up.status === 404 ? "The AI model name is not right. An admin should check aiModel in config/app.config.json." : up.status === 429 || up.status === 529 ? "The AI service is busy. Try again in a minute." : "The AI service returned an error (" + up.status + ")." }); }
  res.status(200).set({ "Content-Type": "text/plain; charset=utf-8", "X-Accel-Buffering": "no" });
  const dec = new TextDecoder(); let buf = "";
  try {
    for await (const chunk of up.body){
      buf += dec.decode(chunk, { stream: true }); let i;
      while ((i = buf.indexOf("\n")) >= 0){
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line.startsWith("data:")) continue;
        try { const ev = JSON.parse(line.slice(5)); if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") res.write(ev.delta.text); } catch {}
      }
    }
  } catch (e){ if (!ctl.signal.aborted) console.error("AI stream stopped", e.message); }
  res.end();
}));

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
