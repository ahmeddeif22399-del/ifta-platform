// sw.js — عامل الخدمة: يخزّن هيكل التطبيق فقط، ولا يلمس أي طلب بيانات
// ترقية النشر: غيّر VERSION (مثال: v2-2026-12-13) وسيُبنى كاش جديد ويُحذف القديم.
const VERSION = "v1-2026-12-12";
const CACHE = "ifta-shell-" + VERSION;

// هيكل فقط: لا شيء فيه يحمل بيانات مستخدم
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./fonts/ReadexPro-var.ttf",
  "./fonts/Amiri-Regular.ttf",
  "./fonts/Amiri-Bold.ttf",
  "./data/program.json",
  "./data/skills.json",
  "./data/test.json"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: "reload" })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("ifta-shell-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isDataRequest(url) {
  // أي طلب بيانات: قاعدة البيانات أو أي مضيف آخر غير موقع المنصة — لا يُخزَّن أبدًا
  return url.pathname.indexOf("/rest/v1/") !== -1 ||
         url.pathname.indexOf("/auth/v1/") !== -1 ||
         url.hostname.indexOf("supabase") !== -1 ||
         url.origin !== self.location.origin;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;                 // كل كتابة تمرّ للشبكة كما هي
  const url = new URL(req.url);

  if (isDataRequest(url)) return;                    // شبكة فقط، بلا تدخّل

  // فتح التطبيق: الشبكة أولًا (فيلتقط أي نشر جديد)، والكاش بديل عند انقطاع الإنترنت
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("./index.html", copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match("./index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  // ملفات ثابتة (نسخها مرقّمة بـ?v=): الكاش أولًا
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
