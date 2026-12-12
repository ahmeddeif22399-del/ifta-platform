// store.js — طبقة البيانات والمصادقة
// وضع محلي كامل على الجهاز (localStorage). الهيكل نفسه جاهز ليُستبدل بمزوّد سحابي عند ربط قاعدة البيانات.
(function (global) {
  "use strict";
  const CFG = global.APP_CONFIG;
  const KEY = CFG.storageKey || "ifta_platform_v1";

  const uid = () =>
    (global.crypto && crypto.randomUUID && crypto.randomUUID()) ||
    "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);

  const nowISO = () => new Date().toISOString();

  // ---- تشفير كلمة المرور ----
  function fallbackHash(str) {
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < str.length; i++) {
      h1 ^= str.charCodeAt(i); h1 = Math.imul(h1, 16777619) >>> 0;
      h2 = (Math.imul(h2 ^ str.charCodeAt(i), 2246822519) + i) >>> 0;
    }
    return "fb$" + h1.toString(16) + h2.toString(16);
  }
  async function hashPassword(password, salt) {
    const data = salt + "::" + password;
    if (global.crypto && global.crypto.subtle && global.crypto.subtle.digest) {
      try {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
        return "s256$" + [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
      } catch (e) { /* يعود إلى البديل */ }
    }
    return fallbackHash(data);
  }

  // ---- التخزين ----
  function blank() {
    return {
      version: 1,
      createdAt: nowISO(),
      settings: {
        registration: { askersOpen: CFG.registration.askersOpen !== false, othersByAdmin: true },
        fatwaApproval: CFG.fatwaApproval || "moderate",
        testMinutes: CFG.testMinutes || 90,
        orgName: CFG.orgName,
        orgSub: CFG.orgSub,
        researcher: CFG.researcher
      },
      users: [], invites: [], questions: [], messages: [], fatwas: [],
      observations: [], submissions: [], selfchecks: [], tests: [], audit: []
    };
  }
  let DB = null;

  function load() {
    if (DB) return DB;
    try {
      const raw = localStorage.getItem(KEY);
      DB = raw ? JSON.parse(raw) : blank();
    } catch (e) {
      DB = blank();
    }
    // ترقية بسيطة للحقول الناقصة
    const b = blank();
    for (const k of Object.keys(b)) if (DB[k] === undefined) DB[k] = b[k];
    return DB;
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(DB));
      if (global.Sync && global.Sync.enabled) setTimeout(() => global.Sync.tick(), 60);
      return true;
    } catch (e) {
      console.error("تعذر الحفظ المحلي", e);
      throw new Error("مساحة التخزين على هذا الجهاز ممتلئة. صدّر نسخة احتياطية واحذف بعض المرفقات.");
    }
  }
  function audit(action, meta) {
    const d = load();
    d.audit.push({ id: uid(), at: nowISO(), action, by: session ? session.userId : null, meta: meta || null });
    if (d.audit.length > 2000) d.audit = d.audit.slice(-2000);
  }

  // ---- الجلسة ----
  let session = null;
  const SKEY = KEY + "_session";
  function restoreSession() {
    try {
      const raw = localStorage.getItem(SKEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      const u = load().users.find((x) => x.id === s.userId);
      if (!u || u.active === false) return null;
      session = { userId: u.id, at: s.at };
      return current();
    } catch (e) { return null; }
  }
  function persistSession() {
    try {
      if (session) localStorage.setItem(SKEY, JSON.stringify(session));
      else localStorage.removeItem(SKEY);
    } catch (e) { /* ignore */ }
  }
  function current() {
    if (!session) return null;
    const u = load().users.find((x) => x.id === session.userId);
    return u || null;
  }


  // ---- تبنّي جلسة سحابية ----
  function adoptUser(u) {
    if (!u || !u.id) return null;
    const d = load();
    let row = d.users.find((x) => x.id === u.id);
    const clean = { id: u.id, name: u.name, role: u.role, code: u.code || null, active: u.active !== false };
    if (!row) d.users.push(Object.assign({ createdAt: nowISO() }, clean));
    else Object.assign(row, clean);
    session = { userId: u.id, at: nowISO() };
    persistSession();
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
    return current();
  }

  // ---- المصادقة ----
  async function register({ name, email, password, role, inviteCode }) {
    if (global.Sync && global.Sync.enabled) {
      const u = await global.Sync.register({ name, email, password, role, inviteCode });
      audit("register", { role });
      return u;
    }
    const d = load();
    name = (name || "").trim();
    email = (email || "").trim().toLowerCase();
    role = role || "asker";
    if (name.length < 3) throw new Error("اكتب الاسم الكامل (٣ أحرف على الأقل).");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("البريد الإلكتروني غير صحيح.");
    if ((password || "").length < 8) throw new Error("كلمة المرور ٨ أحرف على الأقل.");
    if (d.users.some((u) => u.email === email)) throw new Error("هذا البريد مسجَّل بالفعل.");

    if (role === "asker") {
      if (!d.settings.registration.askersOpen) throw new Error("التسجيل العام مغلق حاليًا. تواصل مع إدارة البرنامج.");
    } else if (role === "admin" && d.users.length === 0) {
      // التهيئة الأولى: أول حساب في المنصة هو المدرب/الباحث
    } else {
      // المفتي والراصد والمدير: بحساب دعوة من الإدارة فقط
      const inv = d.invites.find((i) => i.code === (inviteCode || "").trim() && !i.usedBy);
      if (!inv) throw new Error("حساب المفتي أو الراصد يُفتح بدعوة من إدارة البرنامج. أدخل رمز الدعوة.");
      if (inv.role !== role) throw new Error("رمز الدعوة لا يخص هذا الدور.");
      inv.usedBy = email; inv.usedAt = nowISO();
    }
    const salt = uid();
    const user = {
      id: uid(), name, email, role, salt,
      pass: await hashPassword(password, salt),
      active: true, createdAt: nowISO(),
      code: role === "asker" ? "م-" + (d.users.filter((u) => u.role === "asker").length + 1).toString().padStart(3, "0") : null
    };
    d.users.push(user);
    save();
    audit("register", { role });
    session = { userId: user.id, at: nowISO() };
    persistSession();
    return user;
  }

  async function login(email, password) {
    if (global.Sync && global.Sync.enabled) {
      const u = await global.Sync.login(email, password);
      audit("login");
      return u;
    }
    const d = load();
    const u = d.users.find((x) => x.email === (email || "").trim().toLowerCase());
    if (!u) throw new Error("لا يوجد حساب بهذا البريد.");
    if (u.active === false) throw new Error("هذا الحساب موقوف. تواصل مع الإدارة.");
    const h = await hashPassword(password || "", u.salt);
    if (h !== u.pass) throw new Error("كلمة المرور غير صحيحة.");
    session = { userId: u.id, at: nowISO() };
    persistSession();
    audit("login");
    return u;
  }
  function logout() {
    session = null; persistSession();
    if (global.Sync && global.Sync.enabled) { try { global.Sync.logout(); } catch (e) {} }
  }

  async function changePassword(oldPass, newPass) {
    if (global.Sync && global.Sync.enabled) {
      await global.Sync.changePassword(oldPass, newPass);
      audit("change-password");
      return;
    }
    const u = current();
    if (!u) throw new Error("لا جلسة.");
    const h = await hashPassword(oldPass || "", u.salt);
    if (h !== u.pass) throw new Error("كلمة المرور الحالية غير صحيحة.");
    if ((newPass || "").length < 8) throw new Error("كلمة المرور الجديدة ٨ أحرف على الأقل.");
    const salt = uid();
    u.salt = salt; u.pass = await hashPassword(newPass, salt); u.mustChangePass = false;
    save(); audit("change-password");
  }

  // ---- المستخدمون والدعوات ----
  function users() { return load().users.slice(); }
  function userById(id) { return load().users.find((u) => u.id === id) || null; }
  function usersByRole(role) { return load().users.filter((u) => u.role === role && u.active !== false); }
  async function createUser({ name, email, password, role }) {
    if (global.Sync && global.Sync.enabled) {
      const u = await global.Sync.createUser({ name, email, password, role });
      audit("admin-create-user", { role });
      return u;
    }
    const d = load();
    email = (email || "").trim().toLowerCase();
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("البريد الإلكتروني غير صحيح.");
    if (d.users.some((u) => u.email === email)) throw new Error("هذا البريد مسجَّل بالفعل.");
    if ((password || "").length < 8) throw new Error("كلمة المرور ٨ أحرف على الأقل.");
    const salt = uid();
    const u = { id: uid(), name: (name || "").trim(), email, role, salt, pass: await hashPassword(password, salt), active: true, createdAt: nowISO(), code: null };
    d.users.push(u); save(); audit("admin-create-user", { role });
    return u;
  }
  function setUserActive(id, active) {
    if (global.Sync && global.Sync.enabled) {
      const local = userById(id);
      if (local) { local.active = !!active; }
      global.Sync.setActive(id, active).catch((e) => console.warn("setActive:", e.message));
      audit("user-active", { id, active });
      return;
    }
    const u = userById(id); if (!u) return;
    u.active = !!active; save(); audit("user-active", { id, active });
  }
  function createInvite(role) {
    if (global.Sync && global.Sync.enabled) {
      return global.Sync.createInvite(role);
    }
    const d = load();
    const code = "INV-" + Math.random().toString(36).slice(2, 7).toUpperCase();
    const inv = { code, role, createdAt: nowISO(), usedBy: null, usedAt: null };
    d.invites.push(inv); save(); audit("invite", { role });
    return inv;
  }
  function invites() { return load().invites.slice().reverse(); }

  // ---- الأسئلة ----
  function createQuestion({ title, body, category, privacyAck }) {
    const u = current(); if (!u) throw new Error("لا جلسة.");
    if (!privacyAck) throw new Error("لا بد من الإقرار بحجب البيانات المعرِّفة قبل الإرسال.");
    if ((body || "").trim().length < 15) throw new Error("اكتب السؤال في عبارة واضحة (١٥ حرفًا على الأقل).");
    const d = load();
    const q = {
      id: uid(), askerId: u.id, askerName: u.name, askerCode: u.code,
      title: (title || "").trim() || (body || "").trim().slice(0, 60),
      body: (body || "").trim(), category: category || "عام",
      createdAt: nowISO(), status: "new", assignedTo: null, privacyAck: true
    };
    d.questions.push(q); save(); audit("question-create", { id: q.id });
    return q;
  }
  function questions(filter) {
    const d = load();
    let list = d.questions.slice();
    if (filter && filter.askerId) list = list.filter((q) => q.askerId === filter.askerId);
    if (filter && filter.assignedTo) list = list.filter((q) => q.assignedTo === filter.assignedTo);
    return list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }
  function questionById(id) { return load().questions.find((q) => q.id === id) || null; }
  function assignQuestion(id, muftiId) {
    const q = questionById(id); if (!q) return;
    q.assignedTo = muftiId; q.status = "assigned"; q.assignedAt = nowISO();
    save(); audit("question-assign", { id, muftiId });
  }
  function messages(qid) { return load().messages.filter((m) => m.questionId === qid); }
  function addMessage(qid, text) {
    const u = current(); if (!u) throw new Error("لا جلسة.");
    if (!(text || "").trim()) throw new Error("اكتب نص الرسالة.");
    const d = load();
    const m = { id: uid(), questionId: qid, fromId: u.id, fromName: u.name, fromRole: u.role, text: text.trim(), at: nowISO() };
    d.messages.push(m); save(); audit("message", { qid });
    return m;
  }

  // ---- الفتاوى ----
  function fatwaFor(qid) { return load().fatwas.find((f) => f.questionId === qid) || null; }
  function saveFatwa({ questionId, ruling, evidence, conditions, sources, level, notes, send }) {
    const u = current(); if (!u) throw new Error("لا جلسة.");
    if (!(ruling || "").trim()) throw new Error("اكتب الحكم أولًا.");
    const d = load();
    let f = d.fatwas.find((x) => x.questionId === questionId);
    const payload = {
      ruling: ruling.trim(), evidence: (evidence || "").trim(), conditions: (conditions || "").trim(),
      sources: (sources || "").trim(), level: level || "", notes: (notes || "").trim()
    };
    if (!f) {
      f = { id: uid(), questionId, muftiId: u.id, muftiName: u.name, createdAt: nowISO(), status: "draft", ...payload };
      d.fatwas.push(f);
    } else {
      Object.assign(f, payload); f.updatedAt = nowISO();
      if (f.muftiId !== u.id) f.editedBy = u.id;
    }
    if (send) {
      const needsApproval = d.settings.fatwaApproval === "moderate" && u.role !== "admin";
      f.status = needsApproval ? "pending_approval" : "sent";
      if (f.status === "sent") f.sentAt = nowISO(); else f.submittedAt = nowISO();
    }
    const q = questionById(questionId);
    if (q) {
      if (f.status === "sent") q.status = "answered";
      else if (f.status === "pending_approval") q.status = "pending_approval";
      else if (q.status === "new") q.status = "writing";
    }
    save(); audit("fatwa-save", { questionId, send: !!send });
    return f;
  }
  function approveFatwa(questionId, ok) {
    const u = current(); if (!u || u.role !== "admin") throw new Error("الاعتماد من صلاحية المدرب/الباحث.");
    const d = load();
    const f = d.fatwas.find((x) => x.questionId === questionId); if (!f) return;
    if (ok) { f.status = "sent"; f.sentAt = nowISO(); f.approvedBy = u.name; const q = questionById(questionId); if (q) q.status = "answered"; }
    else { f.status = "draft"; f.rejectNote = "أُعيدت للمفتي للمراجعة"; const q = questionById(questionId); if (q) q.status = "writing"; }
    save(); audit("fatwa-approve", { questionId, ok });
  }
  function fatwas() { return load().fatwas.slice(); }

  // ---- الرصد ----
  function saveObservation({ fatwaId, scopeUnit, ratings, evidence, notes }) {
    const u = current(); if (!u) throw new Error("لا جلسة.");
    const d = load();
    let o = d.observations.find((x) => x.fatwaId === fatwaId && x.raterId === u.id);
    if (!o) { o = { id: uid(), fatwaId, raterId: u.id, raterName: u.name, createdAt: nowISO() }; d.observations.push(o); }
    o.scopeUnit = scopeUnit; o.ratings = ratings; o.evidence = evidence || {}; o.notes = (notes || "").trim();
    o.updatedAt = nowISO();
    const vals = Object.values(ratings).filter((v) => v !== null && v !== undefined);
    o.raw = vals.reduce((a, b) => a + b, 0);
    o.count = vals.length;
    o.weighted = o.count ? Stats.round((o.raw / (o.count * 3)) * 100, 2) : 0;
    save(); audit("observation-save", { fatwaId });
    return o;
  }
  function observations(filter) {
    let list = load().observations.slice();
    if (filter && filter.fatwaId) list = list.filter((o) => o.fatwaId === filter.fatwaId);
    if (filter && filter.raterId) list = list.filter((o) => o.raterId === filter.raterId);
    return list;
  }

  // ---- التسليم والتقويم الذاتي ----
  function saveSubmission({ sessionCode, text, fileName, fileSize, fileData, ack }) {
    const u = current(); if (!u) throw new Error("لا جلسة.");
    if (!ack) throw new Error("لا بد من إقرار الأصالة قبل التسليم.");
    if (!(text || "").trim() && !fileData) throw new Error("اكتب المخرج أو أرفق ملفًا.");
    const d = load();
    const s = { id: uid(), sessionCode, userId: u.id, userName: u.name, text: (text || "").trim(), fileName, fileSize, fileData, ack: true, at: nowISO(), status: "submitted" };
    d.submissions.push(s); save(); audit("submission", { sessionCode });
    return s;
  }
  function submissions(filter) {
    let list = load().submissions.slice();
    if (filter && filter.sessionCode) list = list.filter((s) => s.sessionCode === filter.sessionCode);
    if (filter && filter.userId) list = list.filter((s) => s.userId === filter.userId);
    return list.sort((a, b) => (a.at < b.at ? 1 : -1));
  }
  function gradeSubmission(id, { grade, feedback }) {
    const d = load();
    const s = d.submissions.find((x) => x.id === id); if (!s) return;
    s.grade = grade; s.feedback = feedback; s.status = "graded"; s.gradedAt = nowISO();
    save(); audit("submission-grade", { id });
  }
  function saveSelfCheck({ sessionCode, answers, score, total }) {
    const u = current(); if (!u) throw new Error("لا جلسة.");
    const d = load();
    const r = { id: uid(), sessionCode, userId: u.id, answers, score, total, at: nowISO() };
    d.selfchecks.push(r); save();
    return r;
  }
  function selfchecks(filter) {
    let list = load().selfchecks.slice();
    if (filter && filter.userId) list = list.filter((s) => s.userId === filter.userId);
    if (filter && filter.sessionCode) list = list.filter((s) => s.sessionCode === filter.sessionCode);
    return list;
  }

  // ---- الاختبار ----
  function saveTest({ phase, answers, objectiveScore, total, startedAt }) {
    const u = current(); if (!u) throw new Error("لا جلسة.");
    const d = load();
    const t = { id: uid(), userId: u.id, userName: u.name, phase, answers, objectiveScore, total, startedAt, submittedAt: nowISO() };
    d.tests.push(t); save(); audit("test-submit", { phase });
    return t;
  }
  function tests(filter) {
    let list = load().tests.slice();
    if (filter && filter.userId) list = list.filter((t) => t.userId === filter.userId);
    if (filter && filter.phase) list = list.filter((t) => t.phase === filter.phase);
    return list.sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
  }
  function gradeScenario(testId, idx, score) {
    const d = load();
    const t = d.tests.find((x) => x.id === testId); if (!t) return;
    t.scenarioScores = t.scenarioScores || {};
    t.scenarioScores[idx] = score;
    const sc = Object.values(t.scenarioScores).reduce((a, b) => a + b, 0);
    t.total = (t.objectiveScore || 0) + sc;
    save(); audit("scenario-grade", { testId, idx });
  }

  // ---- الإعدادات ----
  function settings() { return load().settings; }
  function setSettings(patch) {
    const d = load();
    d.settings = Object.assign({}, d.settings, patch);
    save(); audit("settings", patch);
    return d.settings;
  }

  // ---- نسخ واستعادة ----
  function exportAll() { return JSON.parse(JSON.stringify(load())); }
  function importAll(obj, merge) {
    if (!obj || typeof obj !== "object" || !Array.isArray(obj.users)) throw new Error("الملف ليس نسخة احتياطية صحيحة.");
    if (!merge) { DB = obj; save(); return; }
    const d = load();
    ["users", "invites", "questions", "messages", "fatwas", "observations", "submissions", "selfchecks", "tests"].forEach((k) => {
      const seen = new Set(d[k].map((x) => x.id));
      (obj[k] || []).forEach((x) => { if (!seen.has(x.id)) d[k].push(x); });
    });
    save();
  }
  function resetAll() { DB = blank(); save(); session = null; persistSession(); }

  global.Store = {
    init() { load(); return restoreSession(); }, adoptUser,
    current, login, logout, register, changePassword,
    users, userById, usersByRole, createUser, setUserActive, createInvite, invites,
    createQuestion, questions, questionById, assignQuestion, messages, addMessage,
    fatwaFor, saveFatwa, approveFatwa, fatwas,
    saveObservation, observations,
    saveSubmission, submissions, gradeSubmission, saveSelfCheck, selfchecks,
    saveTest, tests, gradeScenario,
    settings, setSettings, exportAll, importAll, resetAll,
    uid, nowISO
  };
})(typeof window !== "undefined" ? window : globalThis);
