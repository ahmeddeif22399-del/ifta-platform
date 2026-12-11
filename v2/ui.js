// ui.js — أدوات واجهة مشتركة
(function (global) {
  "use strict";
  const AR = "٠١٢٣٤٥٦٧٨٩";
  function ar(x) { return String(x).replace(/[0-9]/g, (d) => AR[+d]); }
  function num(x) {
    if (x === null || x === undefined || x === "") return "—";
    return String(x).replace(/[0-9]/g, (d) => AR[+d]).replace(".", "٫").replace(/-/g, "−");
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function fmtDate(iso, withTime) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d)) return "—";
    const date = d.toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" });
    if (!withTime) return date;
    return date + " — " + d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
  }
  function ago(iso) {
    const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return "الآن";
    if (s < 3600) return "قبل " + ar(Math.floor(s / 60)) + " دقيقة";
    if (s < 86400) return "قبل " + ar(Math.floor(s / 3600)) + " ساعة";
    return "قبل " + ar(Math.floor(s / 86400)) + " يوم";
  }
  let toastTimer = null;
  function toast(msg, ms) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms || 3200);
  }
  function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function csv(rows) {
    return "\ufeff" + rows.map((r) => r.map((c) => {
      const s = String(c == null ? "" : c);
      return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(",")).join("\n");
  }
  const ROLE = { asker: "مستفتٍ", mufti: "مفتٍ", observer: "راصد", admin: "المدرب/الباحث" };
  const STATUS = {
    new: { t: "بانتظار الإسناد", c: "new" },
    assigned: { t: "مُسند إلى مفتٍ", c: "wait" },
    writing: { t: "قيد الكتابة", c: "wait" },
    pending_approval: { t: "بانتظار الاعتماد", c: "obs" },
    answered: { t: "أُرسلت الفتوى", c: "done" },
    closed: { t: "مغلقة", c: "draft" }
  };
  function statusBadge(s) {
    const v = STATUS[s] || { t: s, c: "draft" };
    return `<span class="badge ${v.c}">${esc(v.t)}</span>`;
  }
  function roleBadge(r) { return `<span class="tag">${esc(ROLE[r] || r)}</span>`; }
  function initials(name) {
    const p = String(name || "").trim().split(/\s+/);
    return (p[0] || "")[0] + (p[1] ? p[1][0] : "");
  }
  function emptyBox(text) { return `<div class="empty">${text}</div>`; }
  global.Views = global.Views || {};
  global.Actions = global.Actions || {};
  global.UI = { ar, num, esc, fmtDate, ago, toast, download, csv, ROLE, STATUS, statusBadge, roleBadge, initials, emptyBox };
})(typeof window !== "undefined" ? window : globalThis);
