/* Host: this app's own server (Railway). */
const backend = (() => {
  const api = async (method, url, body, signal) => {
    const r = await fetch(url, { method, signal, credentials: "same-origin", headers: body ? { "Content-Type": "application/json", "X-Requested-With": "ft" } : { "X-Requested-With": "ft" }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 401){ location.href = "/login"; throw Object.assign(new Error("Please sign in."), { code: "signed_out" }); }
    if (!r.ok){ let j = {}; try { j = await r.json(); } catch {} throw Object.assign(new Error(j.error || "Request failed (" + r.status + ")"), { code: j.code || (r.status === 413 ? "too_large" : "server") }); }
    return r;
  };
  return {
    async me(){ const j = await (await api("GET", "/api/me")).json(); return { id: j.user.id, ai: j.app.ai, appName: j.app.name, tagline: j.app.tagline, label: j.user.name || j.user.email,
      links: [...(j.user.role === "admin" ? [{ text: "People", href: "/admin" }] : []), { text: "AI setup", href: "/ai-setup" }, { text: "Password", href: "/account" }, { text: "Sign out", run: async () => { await api("POST", "/api/logout", {}); location.href = "/login"; } }] }; },
    async listDocs(){ return (await (await api("GET", "/api/docs")).json()).docs; },
    putDoc: (id, doc) => api("PUT", "/api/docs/" + encodeURIComponent(id), doc),
    patchDoc: (id, patch) => api("PATCH", "/api/docs/" + encodeURIComponent(id), patch),
    delDoc: (id) => api("DELETE", "/api/docs/" + encodeURIComponent(id)),
    async sample(prompt, images, signal, onDelta){
      const r = await api("POST", "/api/sample", { prompt, images }, signal); const rd = r.body.getReader(); const dec = new TextDecoder();
      for (;;){ const { done, value } = await rd.read(); if (done) break; const t = dec.decode(value, { stream: true }); if (t) onDelta(t); }
    }
  };
})();
/* Faculty toolbox runtime: gives the page the same services it had inside Claude (saved work, AI writing, downloads),
   backed by this host. `backend` is defined above this code by the file for the host in use. */
(function(){
  if (window.claude && window.claude.use) return;
  const b64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = no; r.readAsDataURL(blob); });
  async function packImages(list){
    const out = [];
    for (const im of (list || [])){
      if (im instanceof Blob) out.push({ media_type: im.type || "image/jpeg", data: await b64(im) });
      else if (typeof im === "string" && im.startsWith("data:")){ const m = /^data:([^;]+);base64,(.*)$/.exec(im); if (m) out.push({ media_type: m[1], data: m[2] }); }
    }
    return out;
  }
  function parseJson(text){
    let t = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    try { return JSON.parse(t); } catch {}
    const a = Math.min(...["{", "["].map(c => { const i = t.indexOf(c); return i < 0 ? Infinity : i; })); const z = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
    if (a !== Infinity && z > a){ try { return JSON.parse(t.slice(a, z + 1)); } catch {} }
    throw Object.assign(new Error("The AI reply could not be read. Try again."), { code: "bad_json" });
  }
  const sample = async (prompt, opts) => {
    opts = opts || {}; let text = "";
    const images = await packImages(opts.images);
    await backend.sample(String(prompt), images, opts.signal, (delta) => { text += delta; if (opts.onText) { try { opts.onText({ text, delta }); } catch {} } }, !!opts.json);
    return { text, truncated: false };
  };
  sample.json = async (prompt, opts) => parseJson((await sample(prompt + "\n\nReply with valid JSON only. No commentary and no code fences.", { ...(opts || {}), onText: null, json: true })).text);
  sample.limits = async () => ({ images: backend.images === false ? null : { maxCount: 5, maxInputBytes: 4.5e6 } });

  let cache = null; const subs = [];
  const snap = () => ({ docs: cache.map(d => ({ id: d.id, data: () => d })) });
  const db = { collection(){ return {
    doc(id){ return {
      async set(doc){ await backend.putDoc(id, doc); if (cache) cache = cache.filter(x => x.id !== id).concat({ ...doc, id }); },
      async update(patch){ await backend.patchDoc(id, patch, cache && cache.find(x => x.id === id)); if (cache) cache = cache.map(x => x.id === id ? { ...x, ...patch } : x); },
      async delete(){ await backend.delDoc(id, cache && cache.find(x => x.id === id)); if (cache) cache = cache.filter(x => x.id !== id); }
    }; },
    onSnapshot(cb, err){ subs.push(cb); backend.listDocs().then(d => { cache = d; cb(snap()); }).catch(e => { console.error(e); if (err) err(e); }); return () => {}; }
  }; } };
  const downloads = { async save({ filename, data }){
    const blob = data instanceof Blob ? data : new Blob([data], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename || "download"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } };
  const ready = backend.me();
  const user = { id: async () => (await ready).id };
  const caps = { db, user, downloads, sample };
  window.claude = { use: async (name) => { const me = await ready; if (!me) return null; if (name === "sample" && me.ai === false) return null; return caps[name] || null; } };

  ready.then((me) => { if (!me) return; const go = () => {
    if (me.appName){ document.title = me.appName; const h = document.querySelector("header.top h1"); if (h && !h.dataset.custom) h.textContent = me.appName; }
    if (me.tagline){ const s = document.querySelector("header.top .sub"); if (s) s.textContent = me.tagline; }
    const no = document.querySelector("#noClaude"); if (no && me.ai === false) no.textContent = "AI writing is not set up yet. Click AI setup at the top to connect Claude or ChatGPT. Everything else works.";
    const bar = document.querySelector("header.top .topright"); if (!bar) return;
    const box = document.createElement("span"); box.className = "row"; box.style.cssText = "gap:10px;font-size:13px";
    const link = (t, fn, href) => { const a = document.createElement("a"); a.textContent = t; a.href = href || "#"; a.style.cssText = "color:inherit;text-underline-offset:3px"; if (fn) a.addEventListener("click", (e) => { e.preventDefault(); fn(); }); return a; };
    const whoEl = document.createElement("span"); whoEl.textContent = me.label || ""; whoEl.style.opacity = ".75"; box.append(whoEl);
    for (const l of (me.links || [])) box.append(link(l.text, l.run, l.href));
    bar.append(box);
  }; if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go(); });
})();
