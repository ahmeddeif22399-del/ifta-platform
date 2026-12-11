// views-queue.js — طابور الأسئلة للمفتي والمدرب
(function () {
  "use strict";
  const V = window.Views;

  V.queue = function (parts, ctx) {
    const u = ctx.user;
    if (!["mufti", "admin"].includes(u.role)) {
      return `<div class="card"><h2>هذه الصفحة للمفتي والمدرب</h2><a class="btn" href="#/home">رجوع</a></div>`;
    }
    const all = Store.questions();
    const groups = [
      ["جديدة في الطابور", all.filter((q) => !q.assignedTo && q.status === "new")],
      ["مُسندة إليّ", all.filter((q) => q.assignedTo === u.id && q.status !== "answered")],
      ["بانتظار الاعتماد", all.filter((q) => q.status === "pending_approval")],
      ["أُجيبت", all.filter((q) => q.status === "answered")]
    ];
    if (u.role === "admin") {
      groups.splice(1, 1, ["مُسندة إلى مفتين", all.filter((q) => q.assignedTo && q.status !== "answered" && q.status !== "pending_approval")]);
    }
    return `
      <div class="spread"><h1 style="margin:0">الأسئلة الواردة</h1>
        <span class="small muted">المجموع: ${UI.ar(all.length)}</span></div>
      ${groups.map(([label, list]) => `
        <div class="section-title"><h2>${UI.esc(label)}</h2><span class="tag">${UI.ar(list.length)}</span><div class="rule"></div></div>
        <div class="list">
          ${list.length ? list.map((q) => {
            const f = Store.fatwaFor(q.id);
            const mufti = q.assignedTo ? Store.userById(q.assignedTo) : null;
            return `<a class="item" href="#/question/${q.id}">
              <div class="t">${UI.esc(q.title)}</div>
              <div class="m">${UI.statusBadge(q.status)}
                <span>${UI.esc(q.askerName)}</span>
                ${mufti ? `<span>المفتي: ${UI.esc(mufti.name)}</span>` : ""}
                ${f && f.status === "pending_approval" ? `<span>أُرسلت ${UI.ago(f.submittedAt)}</span>` : `<span>${UI.ago(q.createdAt)}</span>`}
              </div>
            </a>`;
          }).join("") : UI.emptyBox("لا شيء هنا.")}
        </div>`).join("")}`;
  };
})();
