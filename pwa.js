// pwa.js — تسجيل عامل الخدمة وإتاحة التثبيت على الشاشة الرئيسية
(function () {
  "use strict";
  if (!("serviceWorker" in navigator)) return;
  // لا يعمل من ملف محلي
  if (location.protocol !== "https:" && location.hostname !== "localhost") return;

  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js", { scope: "./" }).then(function (reg) {
      // لو فيه نسخة جديدة جاهزة، فعّلها فورًا
      if (reg.waiting) reg.waiting.postMessage({ type: "skip" });
      reg.addEventListener("updatefound", function () {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener("statechange", function () {
          if (sw.state === "installed" && navigator.serviceWorker.controller) {
            sw.postMessage({ type: "skip" });
          }
        });
      });
    }).catch(function (e) { console.warn("sw:", e.message); });
  });

  // زر تثبيت اختياري يظهر فقط لو المتصفح أعلن إمكانية التثبيت
  let deferred = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    const host = document.getElementById("installSlot");
    if (!host) return;
    host.hidden = false;
    host.onclick = function () {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.then(function () { deferred = null; host.hidden = true; });
    };
  });
  window.addEventListener("appinstalled", function () {
    const host = document.getElementById("installSlot");
    if (host) host.hidden = true;
  });
})();
