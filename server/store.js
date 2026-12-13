// Storage. Uses Postgres when DATABASE_URL is set (Railway). Otherwise a JSON file, for trying it on one computer.
const fs = require("fs"); const path = require("path"); const crypto = require("crypto");
const newId = () => crypto.randomBytes(9).toString("base64url");

function fileStore(file){
  let db = { users: [], docs: {}, usage: {}, settings: {} };
  try { db = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  let t = null; const save = () => { clearTimeout(t); t = setTimeout(() => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + ".tmp", JSON.stringify(db)); fs.renameSync(file + ".tmp", file); }, 50); };
  return {
    kind: "file",
    async init(){},
    async listUsers(){ return db.users.map(u => ({ ...u })); },
    async userByEmail(email){ return db.users.find(u => u.email === email) || null; },
    async userById(id){ return db.users.find(u => u.id === id) || null; },
    async createUser(u){ const row = { id: newId(), active: true, created_at: new Date().toISOString(), ...u }; db.users.push(row); save(); return row; },
    async updateUser(id, patch){ const u = db.users.find(x => x.id === id); if (!u) return null; Object.assign(u, patch); save(); return u; },
    async deleteUser(id){ db.users = db.users.filter(u => u.id !== id); delete db.docs[id]; if (db.settings) delete db.settings["ai:user:" + id]; save(); },
    async listDocs(uid){ return Object.values(db.docs[uid] || {}); },
    async getDoc(uid, id){ return (db.docs[uid] || {})[id] || null; },
    async putDoc(uid, id, data){ (db.docs[uid] = db.docs[uid] || {})[id] = data; save(); },
    async deleteDoc(uid, id){ if (db.docs[uid]) delete db.docs[uid][id]; save(); },
    async getSetting(k){ return (db.settings || {})[k] ?? null; },
    async setSetting(k, v){ db.settings = db.settings || {}; if (v == null) delete db.settings[k]; else db.settings[k] = v; save(); },
    async bumpUsage(uid, day){ const k = uid + "|" + day; db.usage[k] = (db.usage[k] || 0) + 1; for (const x of Object.keys(db.usage)) if (!x.endsWith("|" + day)) delete db.usage[x]; save(); return db.usage[k]; }
  };
}

function pgStore(url){
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1|railway\.internal/.test(url) ? false : { rejectUnauthorized: false } });
  const q = (text, params) => pool.query(text, params);
  const one = async (text, params) => (await q(text, params)).rows[0] || null;
  return {
    kind: "postgres",
    async init(){
      await q(`create table if not exists ft_users (id text primary key, email text unique not null, name text not null default '', role text not null default 'user', pass_hash text not null, active boolean not null default true, must_change boolean not null default false, created_at timestamptz not null default now(), last_login timestamptz)`);
      await q(`create table if not exists ft_docs (user_id text not null references ft_users(id) on delete cascade, id text not null, data jsonb not null, updated_at timestamptz not null default now(), primary key (user_id, id))`);
      await q(`create table if not exists ft_settings (key text primary key, value jsonb not null)`);
      await q(`create table if not exists ft_usage (user_id text not null, day text not null, n integer not null default 0, primary key (user_id, day))`);
    },
    async listUsers(){ return (await q(`select * from ft_users order by created_at`)).rows; },
    userByEmail: (email) => one(`select * from ft_users where email = $1`, [email]),
    userById: (id) => one(`select * from ft_users where id = $1`, [id]),
    async createUser(u){ return one(`insert into ft_users (id, email, name, role, pass_hash, must_change) values ($1,$2,$3,$4,$5,$6) returning *`, [newId(), u.email, u.name || "", u.role || "user", u.pass_hash, !!u.must_change]); },
    async updateUser(id, patch){
      const keys = Object.keys(patch).filter(k => ["email", "name", "role", "pass_hash", "active", "must_change", "last_login"].includes(k)); if (!keys.length) return this.userById(id);
      return one(`update ft_users set ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")} where id = $1 returning *`, [id, ...keys.map(k => patch[k])]);
    },
    async deleteUser(id){ await q(`delete from ft_users where id = $1`, [id]); await q(`delete from ft_settings where key = $1`, ["ai:user:" + id]); },
    async listDocs(uid){ return (await q(`select data from ft_docs where user_id = $1`, [uid])).rows.map(r => r.data); },
    async getDoc(uid, id){ const r = await one(`select data from ft_docs where user_id = $1 and id = $2`, [uid, id]); return r ? r.data : null; },
    async putDoc(uid, id, data){ await q(`insert into ft_docs (user_id, id, data) values ($1,$2,$3) on conflict (user_id, id) do update set data = excluded.data, updated_at = now()`, [uid, id, JSON.stringify(data)]); },
    async deleteDoc(uid, id){ await q(`delete from ft_docs where user_id = $1 and id = $2`, [uid, id]); },
    async getSetting(k){ const r = await one(`select value from ft_settings where key = $1`, [k]); return r ? r.value : null; },
    async setSetting(k, v){ if (v == null) await q(`delete from ft_settings where key = $1`, [k]); else await q(`insert into ft_settings (key, value) values ($1,$2) on conflict (key) do update set value = excluded.value`, [k, JSON.stringify(v)]); },
    async bumpUsage(uid, day){ await q(`delete from ft_usage where day <> $1`, [day]); const r = await one(`insert into ft_usage (user_id, day, n) values ($1,$2,1) on conflict (user_id, day) do update set n = ft_usage.n + 1 returning n`, [uid, day]); return r.n; }
  };
}
module.exports = () => process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL) : fileStore(process.env.DATA_FILE || path.join(__dirname, "..", "data", "data.json"));
