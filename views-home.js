// views-home.js — لوحات البداية لكل دور
(function () {
  "use strict";
  const V = window.Views;

  function statCard(label, value, hint) {
    return `<div class="card tight"><div class="muted small">${UI.esc(label)}</div>
      <div style="font-size:1.7rem;font-weight:700;font-family:var(--font-ui)">${UI.esc(value)}</div>
      ${hint ? `<div class="small muted">${UI.esc(hint)}</div>` : ""}</div>`;
  }

  V.home = function (parts, ctx) {
    const u = ctx.user;
    const s = Store.settings();
    const head = `
      <div class="card hero">
        <h1>${UI.esc(s.orgName)}</h1>
        <p class="small">${UI.esc(s.orgSub)}</p>
        <p class="small muted">مرحبًا ${UI.esc(u.name)} — ${UI.esc(UI.ROLE[u.role])}</p>
      </div>`;

    if (u.role === "asker") {
      const mine = Store.questions({ askerId: u.id });
      const answered = mine.filter((q) => q.status === "answered").length;
      return head + `
      <div class="section-title"><h2>أسئلتي</h2><div class="rule"></div></div>
      <div class="grid cols-3">
        ${statCard("أسئلة أرسلتها", UI.ar(mine.length))}
        ${statCard("فتاوى وصلتني", UI.ar(answered))}
        ${statCard("قيد النظر", UI.ar(mine.length - answered))}
      </div>
      <div class="card" style="margin-top:1rem">
        <div class="spread"><h3 style="margin:0">آخر أسئلتي</h3><a class="btn" href="#/ask">اسأل سؤالًا جديدًا</a></div>
        <div class="list" style="margin-top:.8rem">
          ${mine.length ? mine.slice(0, 5).map((q) => `
            <a class="item" href="#/question/${q.id}">
              <div class="t">${UI.esc(q.title)}</div>
              <div class="m">${UI.statusBadge(q.status)} <span>${UI.ago(q.createdAt)}</span></div>
            </a>`).join("") : UI.emptyBox("لم ترسل سؤالًا بعد. اضغط «اسأل سؤالًا جديدًا».")}
        </div>
      </div>
      <div class="card" style="margin-top:1rem">
        <h3>قبل أن تسأل</h3>
        <p class="small muted" style="margin-bottom:0">لا تُدخل بيانات تُعرّف بك أو بغيرك (اسم كامل، رقم، عنوان، حساب بنكي). اكتب الواقعة بصيغة عامة: «رجل يعمل بالتجارة…». المنصة للتدريب، والفتوى الصادرة منها لا تُغني عن الجهة المختصة.</p>
      </div>`;
    }

    if (u.role === "mufti") {
      const all = Store.questions();
      const mine = all.filter((q) => q.assignedTo === u.id);
      const open = mine.filter((q) => ["assigned", "writing"].includes(q.status));
      const pool = all.filter((q) => !q.assignedTo && q.status === "new");
      return head + `
      <div class="section-title"><h2>عملي</h2><div class="rule"></div></div>
      <div class="grid cols-3">
        ${statCard("أسئلة مُسندة إليّ", UI.ar(mine.length))}
        ${statCard("تحتاج عملًا", UI.ar(open.length))}
        ${statCard("في الطابور العام", UI.ar(pool.length))}
      </div>
      <div class="card" style="margin-top:1rem">
        <div class="spread"><h3 style="margin:0">ما ينتظر جوابي</h3><a class="btn" href="#/queue">الأسئلة الواردة</a></div>
        <div class="list" style="margin-top:.8rem">
          ${open.length ? open.slice(0, 6).map((q) => `
            <a class="item" href="#/question/${q.id}">
              <div class="t">${UI.esc(q.title)}</div>
              <div class="m">${UI.statusBadge(q.status)} <span>${UI.ago(q.createdAt)}</span></div>
            </a>`).join("") : UI.emptyBox("لا شيء بانتظارك الآن.")}
        </div>
      </div>
      <div class="card" style="margin-top:1rem">
        <h3>المسار</h3>
        <p class="small muted" style="margin-bottom:0">تكتب الفتوى وترسلها للاعتماد، ولا تصل المستفتي إلا بعد اعتماد المدرب/الباحث. يُسجَّل وقت كل خطوة، ويُرصد أداؤك على بطاقة المهارات من الفتوى نفسها.</p>
      </div>`;
    }

    if (u.role === "observer") {
      const fat = Store.fatwas().filter((f) => f.status === "sent");
      const mine = Store.observations({ raterId: u.id });
      return head + `
      <div class="section-title"><h2>الرصد</h2><div class="rule"></div></div>
      <div class="grid cols-3">
        ${statCard("فتاوى جاهزة للرصد", UI.ar(fat.length))}
        ${statCard("بطاقات رصدتها", UI.ar(mine.length))}
        ${statCard("بانتظار رصد", UI.ar(fat.filter((f) => !mine.some((o) => o.fatwaId === f.id)).length))}
      </div>
      <div class="card" style="margin-top:1rem">
        <div class="spread"><h3 style="margin:0">ما لم يُرصد بعد</h3><a class="btn" href="#/observe">شاشة الرصد</a></div>
        <div class="list" style="margin-top:.8rem">
          ${fat.filter((f) => !mine.some((o) => o.fatwaId === f.id)).slice(0, 6).map((f) => {
            const q = Store.questionById(f.questionId);
            return `<a class="item" href="#/observe/${f.id}">
              <div class="t">${UI.esc(q ? q.title : "فتوى")}</div>
              <div class="m"><span>المفتي: ${UI.esc(f.muftiName)}</span><span>${UI.ago(f.sentAt || f.createdAt)}</span></div>
            </a>`;
          }).join("") || UI.emptyBox("لا فتاوى بانتظار الرصد.")}
        </div>
      </div>
      <div class="card" style="margin-top:1rem">
        <h3>قاعدة الرصد</h3>
        <p class="small muted" style="margin-bottom:0">الرصد من الفتوى المسلَّمة ومسارها لا من الانطباع. يُقيَّد أمام كل مؤشر دليله من نص الفتوى أو التسجيل، والمؤشر الذي لم تُتح له فرصة الظهور لا يُحسب.</p>
      </div>`;
    }

    // admin
    const users = Store.users();
    const qs = Store.questions();
    const pending = Store.fatwas().filter((f) => f.status === "pending_approval");
    const obs = Store.observations();
    return head + `
    <div class="section-title"><h2>${UI.esc(I18N.t("home.status"))}</h2><div class="rule"></div></div>
    <div class="grid cols-3">
      ${statCard("الحسابات", UI.ar(users.length), "مفتٍ: " + UI.ar(users.filter(x => x.role === "mufti").length) + " · راصد: " + UI.ar(users.filter(x => x.role === "observer").length) + " · مستفتٍ: " + UI.ar(users.filter(x => x.role === "asker").length))}
      ${statCard("الأسئلة", UI.ar(qs.length), "مفتوحة: " + UI.ar(qs.filter(q => q.status !== "answered").length))}
      ${statCard("بانتظار اعتمادي", UI.ar(pending.length), "بطاقات رصد: " + UI.ar(obs.length))}
    </div>
    ${pending.length ? `
      <div class="card" style="margin-top:1rem">
        <h3>فتاوى تنتظر الاعتماد</h3>
        <div class="list">
          ${pending.map((f) => {
            const q = Store.questionById(f.questionId);
            return `<a class="item" href="#/question/${f.questionId}">
              <div class="t">${UI.esc(q ? q.title : "فتوى")}</div>
              <div class="m"><span>المفتي: ${UI.esc(f.muftiName)}</span><span>${UI.ago(f.submittedAt || f.updatedAt || f.createdAt)}</span>${UI.statusBadge("pending_approval")}</div>
            </a>`;
          }).join("")}
        </div>
      </div>` : ""}
    <div class="grid cols-2" style="margin-top:1rem">
      <div class="card">
        <h3>${UI.esc(I18N.t("home.steps"))}</h3>
        <ol class="small" style="margin:0;padding-inline-start:1.1rem">
          <li>افتح حسابات المفتين والراصدين من لوحة الإدارة (بدعوة).</li>
          <li>أعلن رابط المنصة للمستفتين؛ التسجيل العام مفتوح لهم.</li>
          <li>اعتمد الفتاوى من طابور الاعتماد قبل وصولها للمستفتي.</li>
          <li>وزّع الرصد على راصدين اثنين لحساب اتفاق الراصدين.</li>
          <li>صدّر النتائج في هيئة جداول الفصلين الرابع والخامس.</li>
        </ol>
      </div>
      <div class="card">
        <h3>${UI.esc(I18N.t("home.links"))}</h3>
        <div class="btn-row">
          <a class="btn ghost" href="#/admin">إدارة الحسابات</a>
          <a class="btn ghost" href="#/queue">طابور الأسئلة</a>
          <a class="btn ghost" href="#/results">النتائج والتصدير</a>
          <a class="btn ghost" href="#/training">البرنامج التدريبي</a>
        </div>
      </div>
    </div>`;
  };
})();
