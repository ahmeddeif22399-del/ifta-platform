// sync.js — بوابة الجلسات (النسخة المحصَّنة)
// كل قراءة وكتابة تمرّ عبر دوال الخادم بعد التحقق من رمز الجلسة والدور.
// لا يوجد أي وصول مباشر لجدول البيانات، ولا يعمل شيء بدون تسجيل دخول.
(function (global) {
  "use strict";
  const CFG = global.APP_CONFIG || {};
  const SB = CFG.supabase || {};
  const enabled = !!(SB.url && SB.anonKey);
  const TKEY = (CFG.storageKey || "ifta_platform_v1") + "_token";
  const COLL = {
    users: "users", invites: "invites", questions: "questions", messages: "messages",
    fatwas: "fatwas", observations: "observations", submissions: "submissions",
    selfchecks: "selfchecks", tests: "tests"
  };
  const PUSHABLE = ["questions", "messages", "fatwas", "observations", "submissions", "selfchecks", "tests"];

  let token = null, me = null, lastError = null, lastOk = null, timer = null, busy = false, pushed = {};

  const base = () => String(SB.url || "").replace(/\/$/, "");

  function hash(o) {
    const s = JSON.stringify(o);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36) + ":" + s.length;
  }

  async function rpc(fn, args) {
    const headers = {
      apikey: SB.anonKey,
      Authorization: "Bearer " + SB.anonKey,
      "Content-Type": "application/json"
    };
    if (token) headers["x-session"] = token;
    let res;
    try {
      res = await fetch(base() + "/rest/v1/rpc/" + fn, { method: "POST", headers: headers, body: JSON.stringify(args || {}) });
    } catch (e) {
      throw new Error("تعذر الاتصال بالخادم. تأكد من الإنترنت وحاول مرة أخرى.");
    }
    const text = await res.text();
    let data = null;
    if (text) { try { data = JSON.parse(text); } catch (e) { data = text; } }
    if (!res.ok) {
      const msg = (data && (data.message || data.hint || data.details)) || ("خطأ من الخادم (" + res.status + ")");
      const err = new Error(String(msg).replace(/^ERROR:\s*/i, ""));
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function setToken(t) {
    token = t || null;
    try { if (token) localStorage.setItem(TKEY, token); else localStorage.removeItem(TKEY); } catch (e) {}
  }

  async function hasAdmin() {
    try { return !!(await rpc("app_has_admin")); } catch (e) { return false; }
  }
  function current() { return me; }
  function signedIn() { return !!me && !!token; }

  async function adopt(u) {
    me = u;
    if (global.Store && global.Store.adoptUser) global.Store.adoptUser(u);
  }

  function startTimer() {
    if (timer) return;
    timer = setInterval(tick, 12000);
    window.addEventListener("online", tick);
  }

  async function login(email, password) {
    const r = await rpc("app_login", { p_email: email, p_password: password });
    if (!r || r.ok === false) throw new Error((r && r.error) || "تعذر الدخول.");
    setToken(r.token);
    await adopt(r.user);
    await pull();
    startTimer();
    badge();
    return me;
  }

  async function register(p) {
    const r = await rpc("app_register", {
      p_name: p.name, p_email: p.email, p_password: p.password,
      p_role: p.role || "asker", p_invite: p.inviteCode || null
    });
    setToken(r.token);
    await adopt(r.user);
    await pull();
    startTimer();
    badge();
    return me;
  }

  async function createUser(p) {
    const r = await rpc("app_create_user", { p_name: p.name, p_email: p.email, p_password: p.password, p_role: p.role });
    await pull();
    return r;
  }

  async function setActive(id, active) {
    await rpc("app_set_active", { p_id: id, p_active: !!active });
    await pull();
  }

  async function createInvite(role) {
    const r = await rpc("app_create_invite", { p_role: role });
    await pull();
    return r;
  }

  async function changePassword(oldPass, newPass) {
    return rpc("app_change_password", { p_old: oldPass, p_new: newPass });
  }

  async function logout() {
    try { if (token) await rpc("app_logout"); } catch (e) {}
    setToken(null);
    me = null;
    pushed = {};
    if (timer) { clearInterval(timer); timer = null; }
    if (global.Store && global.Store.resetAll) global.Store.resetAll();
  }

  async function restore() {
    let t = null;
    try { t = localStorage.getItem(TKEY); } catch (e) {}
    if (!t) return null;
    setToken(t);
    try {
      const u = await rpc("app_me");
      if (!u) { setToken(null); return null; }
      await adopt(u);
      return u;
    } catch (e) {
      lastError = e.message;
      setToken(null);
      return null;
    }
  }

  async function pull() {
    if (!enabled || !token) return 0;
    const rows = await rpc("app_pull");
    if (!Array.isArray(rows)) return 0;
    const db = global.Store.exportAll();
    const fresh = {};
    Object.keys(COLL).forEach((k) => { fresh[k] = []; });
    rows.forEach((r) => {
      const coll = COLL[r.kind];
      if (!coll) return;
      fresh[coll].push(r.data);
      pushed[r.id] = hash(r.data);
    });
    // الخادم هو المرجع: نستبدل ما نراه بما يسمح به الخادم، فما حُذف أو أُخفي يختفي من الجهاز
    let changed = false;
    Object.keys(COLL).forEach((k) => {
      const before = JSON.stringify(db[k] || []);
      const after = JSON.stringify(fresh[k]);
      if (before !== after) changed = true;
      db[k] = fresh[k];
    });
    if (changed) {
      global.Store.importAll(db, false);
      if (typeof global.render === "function") global.render();
    }
    return changed;
  }

  async function push() {
    if (!enabled || !token) return 0;
    const db = global.Store.exportAll();
    const rows = [];
    PUSHABLE.forEach((k) => {
      (db[k] || []).forEach((row) => {
        if (!row || !row.id) return;
        if (pushed[row.id] === hash(row)) return;
        rows.push({ id: row.id, kind: k, data: row });
      });
    });
    if (!rows.length) return 0;
    let ok = 0;
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100);
      const res = await rpc("app_push", { p_rows: chunk });
      const rejected = (res && res.rejected) || [];
      chunk.forEach((c) => { if (rejected.indexOf(c.id) === -1) { pushed[c.id] = hash(c.data); ok++; } });
      if (rejected.length) console.warn("sync: صفوف لم يُسمح بها", rejected);
    }
    return ok;
  }

  async function tick() {
    if (!enabled || !token || busy) return;
    busy = true;
    try { await push(); await pull(); lastOk = new Date().toISOString(); lastError = null; }
    catch (e) { lastError = e.message; console.warn("sync:", e.message); }
    finally { busy = false; badge(); }
  }

  function badge() {
    if (!enabled || typeof document === "undefined") return;
    let el = document.getElementById("cloudBadge");
    if (!el) {
      el = document.createElement("div");
      el.id = "cloudBadge";
      el.style.cssText = "position:fixed;bottom:8px;inset-inline-start:8px;z-index:9999;font:12px/1.6 system-ui,sans-serif;padding:2px 8px;border-radius:999px;background:#0003;color:#fff;pointer-events:none";
      document.body.appendChild(el);
    }
    const T = (k, f) => (window.I18N ? I18N.t(k, f) : f);
    el.textContent = !signedIn() ? T("sync.guest", "☁ غير مسجّل") : (lastError ? T("sync.offline", "☁ بلا اتصال") : T("sync.live", "☁ متزامن"));
    el.style.background = !signedIn() ? "rgba(90,90,90,.8)" : (lastError ? "rgba(180,30,30,.75)" : "rgba(20,120,70,.75)");
  }

  async function boot() {
    if (!enabled) return null;
    const u = await restore();
    if (!u) { badge(); return null; }
    try { await pull(); } catch (e) { lastError = e.message; }
    startTimer();
    badge();
    return u;
  }

  function stop() { if (timer) clearInterval(timer); timer = null; }

  global.Sync = {
    enabled, boot, stop, tick, push, pull, rpc,
    login, register, createUser, setActive, createInvite, changePassword, logout,
    hasAdmin, current, signedIn,
    status() { return { enabled, signedIn: signedIn(), user: me, lastError, lastOk }; }
  };
})(typeof window !== "undefined" ? window : globalThis);
