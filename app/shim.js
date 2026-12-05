/* Alpha Garage Register: standalone data layer.
   The app was first written against a small "claude.use(...)" API (db, assets, downloads, user, desktop).
   This file provides the same API backed by your own Supabase project, so the app's screens and logic stay unchanged. */
(function () {
  "use strict";
  const cfg = window.GARAGE_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || /YOUR-/.test(cfg.supabaseUrl + cfg.supabaseAnonKey)) {
    document.addEventListener("DOMContentLoaded", () => showMsg("Setup needed", "Put your Supabase URL and anon key in config.js. See README.md."));
    return;
  }
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  window.GARAGE_SB = sb;

  /* ---------- login ---------- */
  let session = null, staff = null;
  const ready = (async () => {
    const { data } = await sb.auth.getSession();
    session = data.session;
    if (!session) session = await loginScreen();
    const sk = "gs_staff_" + session.user.id;
    try { staff = JSON.parse(localStorage.getItem(sk) || "null"); } catch (e) { staff = null; }
    if (staff) loadStaff().then(s => { if (s) { try { localStorage.setItem(sk, JSON.stringify(s)); } catch (e) {} } else if (navigator.onLine) { try { localStorage.removeItem(sk); } catch (e) {} location.reload(); } });
    else { staff = await loadStaff(); if (staff) try { localStorage.setItem(sk, JSON.stringify(staff)); } catch (e) {} }
    if (!staff) { showMsg("No access yet", "You're signed in as " + session.user.email + ", but this login hasn't been added to the shop's staff list. Ask the owner to add you (see README, step 4).", true); throw new Error("not staff"); }
    addSignOut();
    return session;
  })();

  async function loadStaff() {
    const { data, error } = await sb.from("staff").select("user_id,name,role").eq("user_id", session.user.id).maybeSingle();
    if (error) { console.error(error); return null; }
    return data;
  }

  function loginScreen() {
    return new Promise(resolve => {
      const run = () => {
        const w = document.createElement("div");
        w.id = "loginWrap";
        w.innerHTML = `<form id="loginForm" autocomplete="on">
          <img src="logo.png" alt="" style="width:100%;max-width:260px;display:block;margin:0 auto 14px;border-radius:10px">
          <h1>${esc(cfg.appName || "Garage Register")}</h1>
          <p>Sign in to continue.</p>
          <label>Email<input type="email" id="lgEmail" autocomplete="username" required></label>
          <label>Password<input type="password" id="lgPass" autocomplete="current-password" required></label>
          <button type="submit" id="lgGo">Sign in</button>
          <p id="lgErr" role="alert"></p>
        </form>`;
        document.body.appendChild(w);
        w.querySelector("#loginForm").onsubmit = async e => {
          e.preventDefault();
          const btn = w.querySelector("#lgGo"); btn.disabled = true; w.querySelector("#lgErr").textContent = "";
          const { data, error } = await sb.auth.signInWithPassword({ email: w.querySelector("#lgEmail").value.trim(), password: w.querySelector("#lgPass").value });
          btn.disabled = false;
          if (error) { w.querySelector("#lgErr").textContent = "That email and password didn't work."; return; }
          w.remove(); resolve(data.session);
        };
      };
      document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", run) : run();
    });
  }

  function addSignOut() {
    const run = () => {
      const b = document.createElement("button");
      b.id = "signOutBtn"; b.type = "button"; b.textContent = "Sign out (" + (staff.name || session.user.email) + ")";
      b.onclick = async () => { clearLocal(); await sb.auth.signOut(); location.reload(); };
      const host = document.getElementById("view");
      const place = () => { if (location.hash === "#shop-settings" && !document.getElementById("signOutBtn")) host.appendChild(b); };
      new MutationObserver(place).observe(host, { childList: true });
      place();
    };
    document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", run) : run();
  }

  function showMsg(title, text, withSignOut) {
    const run = () => {
      const w = document.createElement("div"); w.id = "loginWrap";
      w.innerHTML = `<div id="loginForm"><h1>${esc(title)}</h1><p>${esc(text)}</p>${withSignOut ? '<button type="button" id="lgOut">Sign out</button>' : ""}</div>`;
      document.body.appendChild(w);
      const o = w.querySelector("#lgOut"); if (o) o.onclick = async () => { clearLocal(); await sb.auth.signOut(); location.reload(); };
    };
    document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", run) : run();
  }
  function clearLocal() { try { Object.keys(localStorage).filter(k => /^gs_(staff|snap)_/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {} }
  function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  const newKey = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "") : Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 20);

  /* ---------- db: one "docs" table (col, id, data) with live updates ---------- */
  const cache = {};            // col -> Map(id -> data)
  const colListeners = {};     // col -> Set(fn)
  const docListeners = {};     // "col/id" -> Set(fn)
  let loadedAll = null;

  const snapKey = () => "gs_snap_" + (session && session.user.id);
  let snapT = null;
  function saveSnap() { clearTimeout(snapT); snapT = setTimeout(() => { try { const o = {}; for (const c in cache) o[c] = [...cache[c]]; const t = JSON.stringify(o); if (t.length < 4e6) localStorage.setItem(snapKey(), t); else localStorage.removeItem(snapKey()); } catch (e) {} }, 1500); }
  async function fetchAll() {
    const fresh = {};
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from("docs").select("col,id,data").order("col").order("id").range(from, from + 999);
      if (error) throw error;
      for (const r of data) (fresh[r.col] ||= new Map()).set(r.id, r.data);
      if (data.length < 1000) break;
    }
    return fresh;
  }
  async function loadAll() {
    let snap = null; try { snap = JSON.parse(localStorage.getItem(snapKey()) || "null"); } catch (e) {}
    if (snap) {
      for (const c in snap) cache[c] = new Map(snap[c]);
      fetchAll().then(fresh => { for (const col of new Set([...Object.keys(cache), ...Object.keys(fresh)])) { cache[col] = fresh[col] || new Map(); emit(col); } saveSnap(); }).catch(() => {});
    } else {
      const fresh = await fetchAll(); for (const c in fresh) cache[c] = fresh[c]; saveSnap();
    }
    sb.channel("docs-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "docs" }, p => {
        if (p.eventType === "DELETE") { const o = p.old || {}; if (o.col) { cache[o.col]?.delete(o.id); emit(o.col, o.id); } return; }
        const r = p.new; (cache[r.col] ||= new Map()).set(r.id, r.data); emit(r.col, r.id);
      })
      .subscribe(status => { if (status === "SUBSCRIBED") resyncSoon(); });
    // catch up after the phone wakes or the connection comes back
    document.addEventListener("visibilitychange", () => { if (!document.hidden) resyncSoon(); });
    window.addEventListener("online", resyncSoon);
  }
  let resyncT = null, firstSub = true;
  function resyncSoon() {
    if (firstSub) { firstSub = false; return; }
    clearTimeout(resyncT);
    resyncT = setTimeout(async () => {
      let fresh; try { fresh = await fetchAll(); } catch (e) { return; }
      for (const col of new Set([...Object.keys(cache), ...Object.keys(fresh)])) { cache[col] = fresh[col] || new Map(); emit(col); }
    }, 300);
  }

  function emit(col, id) {
    saveSnap();
    (colListeners[col] || []).forEach(fn => fn());
    if (id !== undefined) (docListeners[col + "/" + id] || []).forEach(fn => fn());
    else Object.keys(docListeners).filter(k => k.startsWith(col + "/")).forEach(k => docListeners[k].forEach(fn => fn()));
  }
  const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
  const wrapErr = e => { const x = new Error((e && e.message) || "save failed"); x.code = e && e.code; return x; };

  function docRef(col, id) {
    return {
      id,
      async set(data) {
        const d = clone(data);
        const prev = cache[col]?.get(id);
        (cache[col] ||= new Map()).set(id, d); emit(col, id);   // show it right away
        const { error } = await sb.from("docs").upsert({ col, id, data: d });
        if (error) { if (prev === undefined) cache[col].delete(id); else cache[col].set(id, prev); emit(col, id); throw wrapErr(error); }
      },
      async delete() {
        const prev = cache[col]?.get(id);
        cache[col]?.delete(id); emit(col, id);
        const { error } = await sb.from("docs").delete().eq("col", col).eq("id", id);
        if (error) { if (prev !== undefined) { cache[col].set(id, prev); emit(col, id); } throw wrapErr(error); }
      },
      onSnapshot(cb, onErr) {
        const key = col + "/" + id;
        const fire = () => { const v = cache[col]?.get(id); cb({ id, exists: v !== undefined, data: () => clone(v), metadata: { fromCache: false } }); };
        (docListeners[key] ||= new Set()).add(fire);
        loadedAll.then(fire, e => onErr && onErr(e));
        return () => docListeners[key].delete(fire);
      }
    };
  }
  const db = {
    collection(col) {
      return {
        doc(id) { return docRef(col, id || newKey()); },
        onSnapshot(cb, onErr) {
          const fire = () => cb({ docs: [...(cache[col] || new Map())].map(([id, v]) => ({ id, data: () => clone(v) })), metadata: { fromCache: false } });
          (colListeners[col] ||= new Set()).add(fire);
          loadedAll.then(fire, e => onErr && onErr(e));
          return () => colListeners[col].delete(fire);
        }
      };
    },
    doc(path) { const [col, id] = path.split("/"); return docRef(col, id); }
  };

  /* ---------- assets: invoice photos in a private storage bucket ---------- */
  const BUCKET = "attachments";
  const assets = {
    async upload(blob) {
      const type = blob.type || "application/octet-stream";
      const ext = (type.split("/")[1] || "bin").replace(/[^a-z0-9]/gi, "").slice(0, 5);
      const path = new Date().toISOString().slice(0, 7) + "/" + newKey() + "." + ext;
      const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false });
      if (error) throw wrapErr(error);
      return { id: path, contentType: type };
    }
  };
  // The app links pictures as /_blob/<id>. Swap those for short-lived private links.
  const signed = new Map();
  async function signedUrl(path) {
    const hit = signed.get(path); if (hit && hit.exp > Date.now()) return hit.url;
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, 3600);
    if (error) return "";
    signed.set(path, { url: data.signedUrl, exp: Date.now() + 50 * 60 * 1000 });
    return data.signedUrl;
  }
  function fixBlobs(root) {
    (root.querySelectorAll ? root : document).querySelectorAll('img[src^="/_blob/"], a[href^="/_blob/"]').forEach(async el => {
      const attr = el.tagName === "IMG" ? "src" : "href";
      const path = decodeURIComponent(el.getAttribute(attr).slice(7));
      el.setAttribute(attr, el.tagName === "IMG" ? "data:image/gif;base64,R0lGODlhAQABAAAAACw=" : "#");
      const u = await signedUrl(path); if (u) el.setAttribute(attr, u);
    });
  }
  const startObserver = () => new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && fixBlobs(n.parentNode || n)))).observe(document.body, { childList: true, subtree: true });
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", startObserver) : startObserver();

  /* ---------- downloads: normal browser download ---------- */
  const native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      if (native()) {
        // Phone app: save the file, then open the share sheet (Save to Files, email, WhatsApp, print...)
        const { Filesystem, Share } = window.Capacitor.Plugins;
        const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(blob); });
        const safe = (filename || "download").replace(/[\\/:*?"<>|]+/g, "").trim() || "download";
        const w = await Filesystem.writeFile({ path: safe, data: b64, directory: "CACHE" });
        try { await Share.share({ title: safe, files: [w.uri] }); } catch (e) { const x = new Error("cancelled"); x.code = "cancelled"; throw x; }
        return { status: "saved" };
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = filename || "download"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      return { status: "saved" };
    }
  };

  /* ---------- user: owner or manager, from the staff table ---------- */
  const user = {
    async id() { return session.user.id; },
    async isOwner() { return staff.role === "owner"; },
    async email() { return session.user.email || ""; },
    async name() { return staff.name || ""; },
    async changePassword(pw) { const { error } = await sb.auth.updateUser({ password: pw }); if (error) throw new Error(error.message); },
    async admin(action, body) {
      const { data, error } = await sb.functions.invoke("staff-admin", { body: { action, ...(body || {}) } });
      if (error) { let m = error.message; try { const j = await error.context.json(); if (j && j.error) m = j.error; } catch (e) {} throw new Error(m); }
      if (data && data.error) throw new Error(data.error);
      return data;
    },
    async profiles(ids) {
      const { data } = await sb.from("staff").select("user_id,name").in("user_id", ids);
      const out = {}; (data || []).forEach(r => out[r.user_id] = { name: r.name || "" }); return out;
    }
  };

  /* ---------- desktop: install as an app (browser install prompt) ---------- */
  let deferred = null, installed = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || native() || /Electron/.test(navigator.userAgent);
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; });
  window.addEventListener("appinstalled", () => { installed = true; });
  const desktop = { install: {
    async state() { return installed ? "installed" : deferred ? "available" : ""; },
    async request() { if (!deferred) return "unavailable"; deferred.prompt(); const r = await deferred.userChoice; deferred = null; return r.outcome === "accepted" ? "installed" : "dismissed"; }
  } };

  const caps = { db, assets, downloads, user, desktop };
  window.claude = {
    use(name) {
      return ready.then(() => {
        if (name === "db") { loadedAll ||= loadAll(); return loadedAll.then(() => db); }
        if (!(name in caps)) throw new Error("unknown " + name);
        return caps[name];
      });
    }
  };
})();
