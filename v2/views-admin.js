// views-admin.js — إدارة الحسابات والبرنامج، والنتائج والتصدير
(function () {
  "use strict";
  const V = window.Views;
  const A = window.Actions = window.Actions || {};
  const ARD = "٠١٢٣٤٥٦٧٨٩";
  const lat = (x) => String(x).replace(/[٠-٩]/g, (d) => ARD.indexOf(d));

  V.admin = function (parts, ctx) {
    const u = ctx.user;
    if (u.role !== "admin") return `<div class="card"><h2>هذه الصفحة للمدرب/الباحث</h2><a class="btn" href="#/home">رجوع</a></div>`;
    const s = Store.settings();
    const users = Store.users();
    const inv = Store.invites().filter((i) => !i.usedBy);
    return `
      <div class="spread"><h1 style="margin:0">لوحة الإدارة</h1>
        <a class="btn ghost" href="#/results">النتائج والتصدير</a></div>

      <div class="card" style="margin-top:1rem">
        <h2>إنشاء حساب مفتٍ أو راصد</h2>
        <p class="small muted">حسابات المفتين والراصدين تُنشأ من هنا فقط، ولا يسجّل أحد نفسه بهذين الدورين.</p>
        <form id="fNewUser" class="grid cols-2">
          <div>
            <label class="f" for="uName">الاسم الكامل</label>
            <input id="uName" type="text">
            <label class="f" for="uEmail">البريد الإلكتروني</label>
            <input id="uEmail" type="email">
          </div>
          <div>
            <label class="f" for="uRole">الدور</label>
            <select id="uRole"><option value="mufti">مفتٍ</option><option value="observer">راصد</option></select>
            <label class="f" for="uPass">كلمة مرور مؤقتة (٨ أحرف على الأقل)</label>
            <input id="uPass" type="text" placeholder="يسلّمها له ويغيّرها عند أول دخول">
          </div>
          <div style="grid-column:1/-1"><button class="btn" type="submit">إنشاء الحساب</button></div>
        </form>
      </div>

      <div class="card" style="margin-top:1rem">
        <div class="spread"><h2 style="margin:0">رموز الدعوة</h2>
          <div class="btn-row">
            <button class="btn ghost sm" type="button" data-act="invite" data-role="mufti">دعوة مفتٍ</button>
            <button class="btn ghost sm" type="button" data-act="invite" data-role="observer">دعوة راصد</button>
          </div>
        </div>
        <div class="list" style="margin-top:.6rem">
          ${inv.length ? inv.map((i) => `<div class="item"><div class="t" style="direction:ltr;text-align:left">${UI.esc(i.code)}</div>
            <div class="m"><span>${UI.esc(UI.ROLE[i.role])}</span><span>${UI.fmtDate(i.createdAt, false)}</span></div></div>`).join("")
            : `<span class="small muted">لا رموز مفتوحة. أنشئ دعوة إن أردت أن يسجّل المفتي بنفسه.</span>`}
        </div>
      </div>

      <div class="card" style="margin-top:1rem">
        <h2>الحسابات (${UI.ar(users.length)})</h2>
        <div class="tablewrap"><table>
          <thead><tr><th>الاسم</th><th>البريد</th><th>الدور</th><th>الرمز</th><th>الحالة</th><th></th></tr></thead>
          <tbody>
            ${users.map((x) => `<tr>
              <td>${UI.esc(x.name)}</td><td style="direction:ltr;text-align:left">${UI.esc(x.email)}</td>
              <td>${UI.esc(UI.ROLE[x.role] || x.role)}</td><td>${UI.esc(x.code || "—")}</td>
              <td>${x.active === false ? '<span class="badge late">موقوف</span>' : '<span class="badge done">نشط</span>'}</td>
              <td>${x.role === "admin" ? "" : `<button class="btn ghost sm" type="button" data-act="toggleUser" data-id="${x.id}" data-active="${x.active === false ? "1" : "0"}">${x.active === false ? "تنشيط" : "إيقاف"}</button>`}</td>
            </tr>`).join("")}
          </tbody>
        </table></div>
      </div>

      <div class="card" style="margin-top:1rem">
        <h2>إعدادات التشغيل</h2>
        <dl class="kv">
          <dt>التسجيل العام للمستفتين</dt><dd>${s.registration.askersOpen ? "مفتوح" : "مغلق"} — <button class="btn ghost sm" type="button" data-act="toggleReg">${s.registration.askersOpen ? "إغلاق" : "فتح"}</button></dd>
          <dt>المفتون والراصدون</dt><dd>بإنشاء من الإدارة فقط</dd>
          <dt>إرسال الفتوى</dt><dd>${s.fatwaApproval === "moderate" ? "تمرّ على اعتماد المدرب/الباحث قبل وصولها للمستفتي (المعمول به)" : "إرسال مباشر"}</dd>
          <dt>زمن الاختبار</dt><dd>${UI.ar(s.testMinutes)} دقيقة</dd>
        </dl>
        <p class="hint">مسار الاعتماد ثابت في هذه النسخة: لا يبلغ المستفتيَ شيءٌ قبل اعتمادك، ولا يستطيع المفتي تجاوزه.</p>
      </div>

      <div class="card" style="margin-top:1rem">
        <h2>النسخ الاحتياطي</h2>
        <p class="small muted">البيانات في هذه النسخة محفوظة على هذا الجهاز. صدّر نسخة بعد كل جلسة رصد، واستوردها على جهاز آخر عند الحاجة.</p>
        <div class="btn-row">
          <button class="btn" type="button" data-act="backup">تصدير نسخة كاملة (JSON)</button>
          <label class="btn ghost" style="cursor:pointer">استيراد نسخة<input type="file" id="impFile" accept="application/json" hidden></label>
        </div>
      </div>`;
  };

  A.toggleReg = function () {
    const s = Store.settings();
    Store.setSettings({ registration: Object.assign({}, s.registration, { askersOpen: !s.registration.askersOpen }) });
    UI.toast("تم التغيير."); render();
  };
  A.invite = async function (el) {
    const inv = await Store.createInvite(el.dataset.role);
    UI.toast("رمز الدعوة: " + inv.code, 6000); render();
  };
  A.toggleUser = async function (el) {
    Store.setUserActive(el.dataset.id, el.dataset.active === "1");
    UI.toast("تم التغيير."); render();
  };
  A.backup = function () {
    UI.download("نسخة-المنصة-" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify(Store.exportAll(), null, 1), "application/json");
  };
  document.addEventListener("change", (e) => {
    if (e.target.id !== "impFile" || !e.target.files.length) return;
    const f = e.target.files[0];
    const r = new FileReader();
    r.onload = () => {
      try { Store.importAll(JSON.parse(r.result), true); UI.toast("استُوردت النسخة."); render(); }
      catch (err) { UI.toast("تعذر الاستيراد: " + err.message); }
    };
    r.readAsText(f);
  });
  document.addEventListener("submit", async (e) => {
    if (e.target.id !== "fNewUser") return;
    e.preventDefault();
    try {
      await Store.createUser({
        name: document.getElementById("uName").value,
        email: document.getElementById("uEmail").value,
        password: document.getElementById("uPass").value,
        role: document.getElementById("uRole").value
      });
      UI.toast("أُنشئ الحساب. سلّم كلمة المرور لصاحبه ليغيّرها عند أول دخول.");
      render();
    } catch (err) { UI.toast(err.message); }
  });

  // ---------- النتائج ----------
  V.results = function (parts, ctx) {
    const u = ctx.user;
    if (u.role !== "admin") return `<div class="card"><h2>هذه الصفحة للمدرب/الباحث</h2></div>`;
    const obs = Store.observations();
    const skills = window.DATA.skills.skills;
    const fatwas = Store.fatwas().filter((f) => f.status === "sent");
    const tests = Store.tests();
    const pre = tests.filter((t) => t.phase === "pre");
    const post = tests.filter((t) => t.phase === "post");

    // متوسط الدرجة الموزونة لكل مجال من البطاقات
    const domStats = window.DATA.skills.domains.map((d) => {
      const codes = skills.filter((s) => lat(s.code).startsWith(d.no + "/")).map((s) => lat(s.code));
      const vals = [];
      obs.forEach((o) => {
        const nums = Object.keys(o.ratings || {}).filter((n) => o.ratings[n] !== "na");
        const mine = nums.filter((n) => {
          const sk = skills.find((s) => s.indicators.some((i) => String(i.no) === n));
          return sk && codes.includes(lat(sk.code));
        });
        if (mine.length) {
          const raw = mine.reduce((a, n) => a + (+o.ratings[n] || 0), 0);
          vals.push((raw / (mine.length * 3)) * 100);
        }
      });
      return { domain: d.name, n: vals.length, mean: vals.length ? Stats.round(Stats.mean(vals)) : null, sd: vals.length ? Stats.round(Stats.sd(vals)) : null };
    });

    // اتفاق الراصدين على كل الفتاوى المرصودة مرتين
    const pairs = {};
    obs.forEach((o) => { (pairs[o.fatwaId] = pairs[o.fatwaId] || []).push(o); });
    const kappas = [], iccs = [];
    Object.values(pairs).filter((p) => p.length >= 2).forEach(([a, b]) => {
      const nos = Object.keys(a.ratings || {}).filter((n) => a.ratings[n] !== "na" && b.ratings && b.ratings[n] !== undefined && b.ratings[n] !== "na");
      if (nos.length < 2) return;
      const x = nos.map((n) => +a.ratings[n]), y = nos.map((n) => +b.ratings[n]);
      kappas.push(Stats.kappaWeighted(x, y, 4).kappa);
      const ic = Stats.icc21(nos.map((n, i) => [x[i], y[i]])).icc;
      if (ic != null) iccs.push(ic);
    });

    // الاختبار القبلي/البعدي
    const pairsByUser = pre.map((t) => [t, post.find((p) => p.userId === t.userId)]).filter((p) => p[1] && p[1].total != null && p[0].total != null);
    const w = pairsByUser.length ? Stats.wilcoxon(pairsByUser.map((p) => p[0].total), pairsByUser.map((p) => p[1].total)) : null;
    const eff = w ? Stats.effectSizeR(w.z, w.n) : null;

    return `
      <div class="spread"><h1 style="margin:0">النتائج والتصدير</h1>
        <div class="btn-row">
          <button class="btn" type="button" data-act="exportPack">تصدير حزمة الفصلين الرابع والخامس</button>
          <button class="btn ghost" type="button" data-act="exportCsv">تصدير CSV</button>
        </div></div>
      <p class="small muted">كل ما في هذه الصفحة محسوب من بيانات المنصة نفسها، لا مُدخل يدويًّا.</p>

      <div class="grid cols-3" style="margin-top:1rem">
        <div class="card tight"><div class="muted small">فتاوى مرسلة</div><div style="font-size:1.6rem;font-weight:700">${UI.ar(fatwas.length)}</div></div>
        <div class="card tight"><div class="muted small">بطاقات رصد</div><div style="font-size:1.6rem;font-weight:700">${UI.ar(obs.length)}</div></div>
        <div class="card tight"><div class="muted small">اختبارات (قبلي / بعدي)</div><div style="font-size:1.6rem;font-weight:700"><span dir="ltr">${UI.ar(pre.length)} / ${UI.ar(post.length)}</span></div></div>
      </div>

      <div class="card" style="margin-top:1rem">
        <h2>الدرجة الموزونة لكل مجال (من بطاقات الرصد)</h2>
        <div class="tablewrap"><table>
          <thead><tr><th>المجال</th><th class="num">عدد البطاقات</th><th class="num">المتوسط</th><th class="num">الانحراف المعياري</th></tr></thead>
          <tbody>${domStats.map((d) => `<tr><td>${UI.esc(d.domain)}</td><td class="num">${d.n ? UI.num(d.n) : "—"}</td><td class="num">${d.mean !== null ? UI.num(d.mean) : "—"}</td><td class="num">${d.sd !== null ? UI.num(d.sd) : "—"}</td></tr>`).join("")}</tbody>
        </table></div>
        ${obs.length ? "" : `<p class="hint">لا بطاقات رصد بعد؛ يمتلئ الجدول بعد أول رصد معتمد.</p>`}
      </div>

      <div class="card" style="margin-top:1rem">
        <h2>اتفاق الراصدين</h2>
        ${kappas.length ? `<dl class="kv">
          <dt>عدد الفتاوى المرصودة مرتين</dt><dd>${UI.ar(kappas.length)}</dd>
          <dt>متوسط كابا الموزون</dt><dd>${UI.num(Stats.round(Stats.mean(kappas)))}</dd>
          <dt>متوسط ICC(2,1)</dt><dd>${iccs.length ? UI.num(Stats.round(Stats.mean(iccs))) : "—"}</dd>
        </dl>` : `<p class="small muted">يُحسب بعد أن يرصد راصدان الفتوى نفسها.</p>`}
      </div>

      <div class="card" style="margin-top:1rem">
        <h2>القياس القبلي والبعدي</h2>
        ${w && w.n ? `<dl class="kv">
          <dt>عدد الأزواج</dt><dd>${UI.ar(w.n)}</dd>
          <dt>متوسط القبلي</dt><dd>${UI.num(Stats.round(Stats.mean(pairsByUser.map((p) => p[0].total))))}</dd>
          <dt>متوسط البعدي</dt><dd>${UI.num(Stats.round(Stats.mean(pairsByUser.map((p) => p[1].total))))}</dd>
          <dt>ويلكوكسون: Z</dt><dd>${UI.num(w.z)}</dd>
          <dt>الدلالة (p)</dt><dd>${UI.num(w.p)}</dd>
          <dt>حجم الأثر (r)</dt><dd>${UI.num(eff)}</dd>
        </dl>` : `<p class="small muted">يُحسب بعد إتمام اختبار قبلي وبعدي للمتدرب نفسه.</p>`}
      </div>`;
  };

  A.exportCsv = function () {
    const rows = [["question_id", "asker", "title", "status", "created", "mufti", "sent", "observation_raw", "observation_weighted"]];
    Store.questions().forEach((q) => {
      const f = Store.fatwaFor(q.id);
      const o = f ? Store.observations({ fatwaId: f.id })[0] : null;
      rows.push([q.id, q.askerName, q.title, q.status, q.createdAt, f ? f.muftiName : "", f && f.sentAt ? f.sentAt : "", o ? o.raw : "", o ? o.weighted : ""]);
    });
    UI.download("أسئلة-وفتاوى-" + new Date().toISOString().slice(0, 10) + ".csv", UI.csv(rows), "text/csv;charset=utf-8");
  };
  A.exportPack = function () {
    const obs = Store.observations();
    const skills = window.DATA.skills.skills;
    const lines = [];
    lines.push("# حزمة نتائج المنصة — جاهزة لجداول الفصلين الرابع والخامس");
    lines.push("تاريخ التصدير," + new Date().toISOString());
    lines.push("");
    lines.push("## جدول (٤/١): توزيع الأسئلة والفتاوى");
    lines.push("المؤشر,القيمة");
    lines.push("عدد الأسئلة," + Store.questions().length);
    lines.push("عدد الفتاوى المرسلة," + Store.fatwas().filter((f) => f.status === "sent").length);
    lines.push("عدد بطاقات الرصد," + obs.length);
    lines.push("");
    lines.push("## جدول (٤/٢): الدرجة الموزونة لكل مجال");
    lines.push("المجال,عدد البطاقات,المتوسط,الانحراف المعياري");
    window.DATA.skills.domains.forEach((d) => {
      const codes = skills.filter((s) => lat(s.code).startsWith(d.no + "/")).map((s) => lat(s.code));
      const vals = [];
      obs.forEach((o) => {
        const nums = Object.keys(o.ratings || {}).filter((n) => o.ratings[n] !== "na");
        const mine = nums.filter((n) => {
          const sk = skills.find((s) => s.indicators.some((i) => String(i.no) === n));
          return sk && codes.includes(lat(sk.code));
        });
        if (mine.length) vals.push((mine.reduce((a, n) => a + (+o.ratings[n] || 0), 0) / (mine.length * 3)) * 100);
      });
      lines.push([d.name, vals.length, vals.length ? Stats.round(Stats.mean(vals)) : "", vals.length ? Stats.round(Stats.sd(vals)) : ""].join(","));
    });
    lines.push("");
    lines.push("## جدول (٤/٣): درجات الرصد لكل فتوى");
    lines.push("فتوى,المفتي,الراصد,الخام,القصوى,الموزونة");
    obs.forEach((o) => {
      const f = Store.fatwas().find((x) => x.id === o.fatwaId);
      const q = f ? Store.questionById(f.questionId) : null;
      lines.push([q ? q.title : "", f ? f.muftiName : "", o.raterName, o.raw, o.count * 3, o.weighted].join(","));
    });
    UI.download("حزمة-النتائج-" + new Date().toISOString().slice(0, 10) + ".csv", "\ufeff" + lines.join("\n"), "text/csv;charset=utf-8");
  };
})();
