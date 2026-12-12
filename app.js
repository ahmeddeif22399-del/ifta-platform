// app.js — النواة: تحميل البيانات، التوجيه، الهيكل العام
(function () {
  "use strict";
  const CFG = window.APP_CONFIG;
  const app = document.getElementById("app");
  const DATA = { program: null, skills: null, test: null };
  window.DATA = DATA;
  window.Views = window.Views || {};

  // ---------- تحميل البيانات المعتمدة ----------
  async function loadData() {
    const get = async (p) => {
      const r = await fetch(p, { cache: "no-store" });
      if (!r.ok) throw new Error("تعذر تحميل " + p);
      return r.json();
    };
    const [program, skills, test] = await Promise.all([
      get("data/program.json"), get("data/skills.json"), get("data/test.json")
    ]);
    DATA.program = program; DATA.skills = skills; DATA.test = test;
  }

  // ---------- التوجيه ----------
  function parseHash() {
    const h = (location.hash || "#/").replace(/^#\/?/, "");
    const parts = h.split("/").filter(Boolean).map(decodeURIComponent);
    return parts.length ? parts : ["home"];
  }
  function go(path) { location.hash = "#/" + path.replace(/^#?\/?/, ""); }
  window.go = go;

  const navLabels = () => ({
    home: I18N.t("nav.home"), admin: I18N.t("nav.admin"), queue: I18N.t("nav.queue"),
    observe: I18N.t("nav.observe"), results: I18N.t("nav.results"), training: I18N.t("nav.training"),
    tools: I18N.t("nav.tools"), bank: I18N.t("nav.bank"), ask: I18N.t("nav.ask"), myquestions: I18N.t("nav.myquestions")
  });
  const NAV = {
    asker: ["home", "ask", "myquestions", "training", "tools", "bank"],
    mufti: ["home", "queue", "training", "tools", "bank"],
    observer: ["home", "observe", "training", "tools", "bank"],
    admin: ["home", "admin", "queue", "observe", "results", "training", "tools", "bank"]
  };

  function renderChrome() {
    const u = Store.current();
    const bar = document.getElementById("topbar");
    const nav = document.getElementById("nav");
    const chip = document.getElementById("userchip");
    if (!u) { bar.hidden = true; return; }
    bar.hidden = false;
    document.getElementById("orgName").textContent = I18N.t("app.name", Store.settings().orgName || CFG.orgName);
    const cur = parseHash()[0];
    const L = navLabels();
    nav.innerHTML = (NAV[u.role] || NAV.asker)
      .map((r) => `<a href="#/${r}" class="${cur === r || (r === "training" && cur.startsWith("unit")) || (r === "training" && cur.startsWith("session")) || (r === "training" && cur.startsWith("test")) ? "on" : ""}">${UI.esc(L[r] || r)}</a>`)
      .join("");
    chip.innerHTML = `<span class="who">${UI.esc(u.name)} · ${UI.esc(I18N.t("role." + u.role, UI.ROLE[u.role]))}</span>
      <button type="button" data-act="lang">${UI.esc(I18N.t("lang.switch"))}</button>
      <button type="button" data-act="logout">${UI.esc(I18N.t("action.logout"))}</button>`;
  }

  // ---------- التشغيل ----------
  async function render() {
    const u = Store.current();
    const parts = parseHash();
    const name = parts[0];
    const authed = !!u;
    // أول تشغيل: لا حسابات بعد، فالصفحة الوحيدة هي التهيئة
    const cloud = !!(window.Sync && Sync.enabled);
    if (cloud && !(Sync.signedIn && Sync.signedIn()) && !["bank", "login", "register", "about", "setup"].includes(name)) { go("login"); return; }
    if (!cloud && !Store.users().length && name !== "setup") { location.hash = "#/setup"; return; }
    const publicRoutes = ["login", "register", "about", "setup"];
    const openRoutes = ["bank", "login", "register", "about", "setup"];
    if (!authed && !openRoutes.includes(name)) { go("login"); return; }
    if (authed && publicRoutes.includes(name)) { go("home"); return; }
    renderChrome();
    const view = window.Views[name] || window.Views.home;
    if (!view) { app.innerHTML = "<div class='empty'>الصفحة غير موجودة.</div>"; return; }
    try {
      const out = await view(parts.slice(1), { user: u, data: DATA });
      if (out == null) return;
      app.innerHTML = typeof out === "string" ? out : out.html;
      if (typeof out === "object" && typeof out.mount === "function") out.mount(app);
      window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    } catch (err) {
      console.error(err);
      app.innerHTML = `<div class="card"><h2>تعذر عرض الصفحة</h2><p class="muted">${UI.esc(err.message || err)}</p>
        <button class="btn ghost" data-act="reload">إعادة المحاولة</button></div>`;
    }
  }
  window.render = render;

  // ---------- أحداث عامة ----------
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-act]");
    if (!t) return;
    const act = t.dataset.act;
    try {
      if (act === "lang") { I18N.toggle(); return; }
      if (act === "logout") { Store.logout(); go("login"); render(); return; }
      if (act === "reload") { render(); return; }
      const h = window.Actions && window.Actions[act];
      if (h) { e.preventDefault(); await h(t, e); }
    } catch (err) {
      UI.toast(err.message || String(err), 4200);
    }
  });
  window.addEventListener("hashchange", render);

  (async function boot() {
    try {
      Store.init();
      await loadData();
      if (window.Sync && Sync.enabled) {
        const me = await Sync.boot();
        if (!me) {
          try { Store.resetAll(); } catch (e) {}   // لا بيانات محلية بدون جلسة
          const has = await Sync.hasAdmin();
          const want = has ? "#/login" : "#/setup";
          const here = (location.hash || "").replace(/^#\/?/, "").split("/")[0];
          if (here !== "bank" && location.hash !== want) location.hash = want;
          render();
          return;
        }
      }
      if (!Store.users().length) {
        if (location.hash !== "#/setup") { location.hash = "#/setup"; }
        else { render(); }
        return;
      }
      render();
    } catch (err) {
      console.error(err);
      app.innerHTML = `<div class="card"><h2>تعذر تشغيل المنصة</h2>
        <p>${UI.esc(err.message || err)}</p>
        <p class="muted small">إن فُتحت الصفحة من الملف مباشرة فقد يمنع المتصفح تحميل بياناتها. شغّلها من خادم (أو من رابط النشر).</p></div>`;
    }
  })();
})();
