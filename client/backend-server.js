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
