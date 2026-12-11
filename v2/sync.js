// sync.js — مزامنة بيانات المنصة مع Supabase (وضع السحابة)
// يعمل فقط عند ملء supabase.url و supabase.anonKey في config.js.
// الفكرة: كل كائن (سؤال، فتوى، رصد، حساب، تسليم، اختبار) صفٌّ في جدول records،
// والمقارنة بالبصمة (hash) فلا يُرفع إلا ما تغيّر.
(function (global) {
  "use strict";
  const CFG = global.APP_CONFIG || {};
  const SB = CFG.supabase || {};
  const enabled = !!(SB.url && SB.anonKey);
  const AUTH_KEY = "ifta_sb_session";
  let session = null;       // { access_token, refresh_token, user }
  let pushed = {};          // id -> hash
  let lastPull = "1970-01-01T00:00:00Z";
  let timer = null;
  let busy = false;

  const COLLECTIONS = {
    users: "users", invites: "invites", questions: "questions", messages: "messages",
    fatwas: "fatwas", observations: "observations", submissions: "submissions",
    selfchecks: "selfchecks", tests: "tests"
  };

  function hash(obj) {
    const s = JSON.stringify(obj);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36) + ":" + s.length;
  }

  async function api(path, opts = {}) {
    const res = await fetch(SB.url.replace(/\/$/, "") + path, {
      ...opts,
      headers: {
        apikey: SB.anonKey,
        Authorization: "Bearer " + (session ? session.access_token : SB.anonKey),
        "Content-Type": "application/json",
        Prefer: "return=minimal",
        ...(opts.headers || {})
      }
    });
    const text = await res.text();
    if (!res.ok) throw new Error(res.status + " " + text.slice(0, 200));
    return text ? JSON.parse(text) : null;
  }

  // ---------- المصادقة ----------
  async function signUp(email, password) {
    const r = await api("/auth/v1/signup", { method: "POST", body: JSON.stringify({ email, password }) });
    return r;
  }
  async function signIn(email, password) {
    const r = await api("/auth/v1/token?grant_type=password", {
      method: "POST", body: JSON.stringify({ email, password })
    });
    session = { access_token: r.access_token, refresh_token: r.refresh_token, user: r.user };
    try { localStorage.setItem(AUTH_KEY, JSON.stringify(session)); } catch (e) {}
    return session;
  }
  async function restore() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      if (!raw) return null;
      session = JSON.parse(raw);
      // تحقق سريع من صلاحية الرمز
      const r = await api("/auth/v1/user");
      session.user = r;
      return session;
    } catch (e) { session = null; try { localStorage.removeItem(AUTH_KEY); } catch (_) {} return null; }
  }
  function signOut() {
    session = null;
    try { localStorage.removeItem(AUTH_KEY); } catch (e) {}
  }
  const currentUser = () => (session ? session.user : null);

  // ---------- المزامنة ----------
  function entities(db) {
    const out = [];
    for (const [coll, kind] of Object.entries(COLLECTIONS)) {
      (db[coll] || []).forEach((row) => {
        if (!row || !row.id) return;
        out.push({ id: row.id, kind, data: row });
      });
    }
    return out;
  }

  async function push() {
    if (!enabled) return;
    const db = global.Store.exportAll();
    const rows = entities(db).filter((r) => pushed[r.id] !== hash(r.data));
    if (!rows.length) return;
    // دفعات من ١٠٠ صف
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100).map((r) => ({
        id: r.id, kind: r.kind, data: r.data, updated_at: new Date().toISOString()
      }));
      await api("/rest/v1/records?on_conflict=id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify(chunk)
      });
      chunk.forEach((c) => { pushed[c.id] = hash(c.data); });
    }
  }

  async function pull() {
    if (!enabled) return 0;
    const rows = await api(`/rest/v1/records?select=id,kind,data,updated_at&updated_at=gt.${encodeURIComponent(lastPull)}&order=updated_at.asc&limit=1000`);
    if (!rows || !rows.length) return 0;
    const db = global.Store.exportAll();
    let changed = 0;
    rows.forEach((r) => {
      if (r.data && r.data.__deleted) {
        if (r.updated_at > lastPull) lastPull = r.updated_at;
        return;
      }
      const coll = COLLECTIONS[r.kind];
      if (!coll) return;
      const list = db[coll] || (db[coll] = []);
      const idx = list.findIndex((x) => x.id === r.id);
      const h = hash(r.data);
      if (idx === -1) { list.push(r.data); changed++; }
      else if (hash(list[idx]) !== h) { list[idx] = r.data; changed++; }
      pushed[r.id] = h;
      if (r.updated_at > lastPull) lastPull = r.updated_at;
    });
    if (changed) {
      global.Store.importAll(db, false);
      if (typeof global.render === "function") global.render();
    }
    return changed;
  }

  async function tick() {
    if (busy) return;
    busy = true;
    try { await push(); await pull(); lastOk = new Date().toISOString(); lastError = null; }
    catch (e) { lastError = e.message; console.warn("sync:", e.message); }
    finally { busy = false; try { badge(); } catch (_) {} }
  }


  // مؤشر صغير لحالة السحابة
  function badge() {
    if (!enabled || typeof document === "undefined") return;
    let el = document.getElementById("cloudBadge");
    if (!el) {
      el = document.createElement("div");
      el.id = "cloudBadge";
      el.style.cssText = "position:fixed;bottom:8px;inset-inline-start:8px;z-index:9999;font:12px/1.6 system-ui,sans-serif;padding:2px 8px;border-radius:999px;background:#0003;color:#fff;pointer-events:none";
      document.body.appendChild(el);
    }
    el.textContent = lastError ? "☁ بلا اتصال" : "☁ متزامن";
    el.style.background = lastError ? "rgba(180,30,30,.75)" : "rgba(20,120,70,.75)";
  }
  let lastError = null, lastOk = null;
  async function start() {
    if (!enabled) return;
    try { await restore(); } catch (e) {}
    try { await pull(); } catch (e) { lastError = e.message; console.warn("sync start:", e.message); }
    timer = setInterval(tick, 12000);
    window.addEventListener("online", tick);
    if (typeof document !== "undefined") {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", badge);
      else badge();
    }
  }
  function stop() { if (timer) clearInterval(timer); timer = null; }

  global.Sync = {
    enabled, start, stop, tick, push, pull,
    signIn, signUp, signOut, restore, currentUser,
    status() { return { enabled, signedIn: !!session, lastPull, lastError, lastOk }; }
  };
})(typeof window !== "undefined" ? window : globalThis);
