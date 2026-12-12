// i18n.js — طبقة الترجمة: عربي/إنجليزي مع اتجاه صحيح لكل صفحة
(function () {
  "use strict";
  const KEY = "ifta_lang";

  const DICT = {
    ar: {
      "app.name": "منصة الفتوى الرقمية",
      "app.short": "الفتوى الرقمية",
      "app.sub": "برنامج تدريبي قائم على تطبيقات الذكاء الاصطناعي في تنمية مهارات الفتوى الرقمية",
      "role.admin": "المدرب/الباحث",
      "role.mufti": "مفتٍ",
      "role.observer": "راصد",
      "role.asker": "مستفتٍ",
      "nav.home": "الرئيسية",
      "nav.admin": "لوحة الإدارة",
      "nav.queue": "طابور الأسئلة",
      "nav.observe": "الرصد",
      "nav.results": "النتائج والتصدير",
      "nav.training": "البرنامج التدريبي",
      "nav.tools": "أدوات مساعدة",
      "nav.bank": "بنك الفتاوى",
      "nav.ask": "اسأل سؤالك",
      "nav.myquestions": "أسئلتي",
      "action.logout": "خروج",
      "action.login": "دخول",
      "action.search": "بحث",
      "action.back": "رجوع",
      "lang.switch": "English",
      "login.hero": "منصة إفتاء تدريبية: يسأل المستفتي، ويجيب المفتي بفتوى، ويعتمدها الباحث، ويُرصد الأداء على بطاقة المهارات، وتُستخرج النتائج من المنصة نفسها.",
      "sync.guest": "☁ غير مسجّل",
      "sync.live": "☁ متزامن",
      "sync.offline": "☁ بلا اتصال",
      "login.title": "الدخول",
      "login.email": "البريد الإلكتروني",
      "login.password": "كلمة المرور",
      "login.new": "حساب جديد",
      "login.note": "حسابات المفتين والراصدين تُفتح بدعوة من إدارة البرنامج. المستفتي يسجّل بنفسه.",
      "login.bank": "تصفّح بنك الفتاوى",
      "setup.title": "تهيئة أولى",
      "setup.note": "لم يُنشأ أي حساب بعد. أنشئ حساب المدرب/الباحث (صاحب البرنامج) أولًا؛ منه تُفتح حسابات المفتين والراصدين، ويُدار البرنامج والرصد والنتائج.",
      "setup.name": "الاسم الكامل",
      "setup.create": "إنشاء الحساب والبدء",
      "home.hello": "مرحبًا",
      "home.status": "حالة البرنامج",
      "home.accounts": "الحسابات",
      "home.questions": "الأسئلة",
      "home.open": "مفتوحة",
      "home.pending": "بانتظار اعتمادي",
      "home.observations": "بطاقات رصد",
      "home.steps": "خطوات التشغيل",
      "home.links": "روابط سريعة",
      "bank.title": "بنك الفتاوى",
      "bank.sub": "فتاوى معتمدة تُنشر بلا اسم السائل وبصياغة عامة للسؤال، للانتفاع بها.",
      "bank.search": "ابحث في الفتاوى",
      "bank.placeholder": "كلمة في السؤال أو الحكم أو التصنيف…",
      "bank.empty": "لا فتاوى منشورة بعد.",
      "bank.loading": "جارٍ التحميل…",
      "bank.count": "فتوى منشورة",
      "bank.question": "السؤال",
      "bank.ruling": "الحكم",
      "bank.evidence": "المسوغات",
      "bank.conditions": "القيود والشروط",
      "bank.sources": "المصادر",
      "bank.mufti": "المفتي",
      "tools.title": "أدوات مساعدة",
      "tools.sub": "أدوات خارجية تعين على خطوات العمل: التحقق، والأصل العلمي، والقراءة، والصياغة، والترجمة.",
      "tools.warn": "الأداة تساعد، والفتوى للمفتي.",
      "tools.warn.note": "لا يُنقل حكم من أداة، ولا يُعتمد قول بلا أصل تتحقق منه.",
      "tools.step": "الخطوة التي تخدمها:",
      "tools.open": "افتح",
      "tools.privacy": "كل أداة تفتح في تبويب جديد خارج المنصة. لا تُرسل إلى أي أداة بيانات المستفتي أو ما يعرّف به."
    },
    en: {
      "app.name": "Digital Fatwa Platform",
      "app.short": "Digital Fatwa",
      "app.sub": "A training programme built on AI applications for developing digital fatwa skills",
      "role.admin": "Trainer / Researcher",
      "role.mufti": "Mufti",
      "role.observer": "Observer",
      "role.asker": "Questioner",
      "nav.home": "Home",
      "nav.admin": "Admin",
      "nav.queue": "Questions",
      "nav.observe": "Observation",
      "nav.results": "Results & export",
      "nav.training": "Training programme",
      "nav.tools": "Helper tools",
      "nav.bank": "Fatwa library",
      "nav.ask": "Ask a question",
      "nav.myquestions": "My questions",
      "action.logout": "Sign out",
      "action.login": "Sign in",
      "action.search": "Search",
      "action.back": "Back",
      "lang.switch": "العربية",
      "login.hero": "A training ifta platform: the questioner asks, the mufti answers with a fatwa, the researcher approves it, performance is observed on the skills card, and results are produced from the platform itself.",
      "sync.guest": "☁ Signed out",
      "sync.live": "☁ Synced",
      "sync.offline": "☁ Offline",
      "login.title": "Sign in",
      "login.email": "Email",
      "login.password": "Password",
      "login.new": "New account",
      "login.note": "Mufti and observer accounts are opened by invitation from the programme admin. Questioners register themselves.",
      "login.bank": "Browse the fatwa library",
      "setup.title": "First setup",
      "setup.note": "No accounts yet. Create the trainer/researcher account first; from it the mufti and observer accounts are opened, and the programme, observation and results are managed.",
      "setup.name": "Full name",
      "setup.create": "Create account and start",
      "home.hello": "Welcome",
      "home.status": "Programme status",
      "home.accounts": "Accounts",
      "home.questions": "Questions",
      "home.open": "Open",
      "home.pending": "Awaiting approval",
      "home.observations": "Observation cards",
      "home.steps": "How to run it",
      "home.links": "Quick links",
      "bank.title": "Fatwa library",
      "bank.sub": "Approved fatwas published without the questioner's name and with a general wording of the question, for public benefit.",
      "bank.search": "Search the fatwas",
      "bank.placeholder": "A word in the question, ruling or category…",
      "bank.empty": "No published fatwas yet.",
      "bank.loading": "Loading…",
      "bank.count": "published fatwas",
      "bank.question": "Question",
      "bank.ruling": "Ruling",
      "bank.evidence": "Evidence",
      "bank.conditions": "Conditions",
      "bank.sources": "Sources",
      "bank.mufti": "Mufti",
      "tools.title": "Helper tools",
      "tools.sub": "External tools that serve the steps of the work: verification, primary sources, reading, drafting and translation.",
      "tools.warn": "The tool helps; the fatwa belongs to the mufti.",
      "tools.warn.note": "No ruling is taken from a tool, and no statement is relied on without a source you verify.",
      "tools.step": "Step it serves:",
      "tools.open": "Open",
      "tools.privacy": "Each tool opens in a new tab outside the platform. Never send a questioner's data or anything identifying to any tool."
    }
  };

  let lang = "ar";
  try { lang = localStorage.getItem(KEY) || "ar"; } catch (e) {}
  if (!DICT[lang]) lang = "ar";

  function t(key, fallback) {
    const d = DICT[lang] || DICT.ar;
    if (d[key] != null) return d[key];
    if (DICT.ar[key] != null) return DICT.ar[key];
    return fallback != null ? fallback : key;
  }

  function dir() { return lang === "ar" ? "rtl" : "ltr"; }

  function apply() {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir();
    const b = document.body;
    if (b) b.classList.toggle("lang-en", lang === "en");
  }

  function setLang(l) {
    if (!DICT[l]) return;
    lang = l;
    try { localStorage.setItem(KEY, l); } catch (e) {}
    apply();
    if (typeof window.render === "function") window.render();
  }

  apply();

  window.I18N = { t, dir, apply, setLang, get lang() { return lang; }, toggle() { setLang(lang === "ar" ? "en" : "ar"); } };
})();
