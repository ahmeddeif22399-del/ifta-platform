// views-asker.js — سؤال جديد وأسئلتي
(function () {
  "use strict";
  const V = window.Views;

  V.ask = function (parts, ctx) {
    const u = ctx.user;
    if (u.role !== "asker" && u.role !== "admin") {
      return `<div class="card"><h2>هذه الصفحة للمستفتين</h2><p class="muted">حسابك ${UI.esc(UI.ROLE[u.role])}، والسؤال يُرسل من حساب مستفتٍ.</p><a class="btn" href="#/home">رجوع</a></div>`;
    }
    return {
      html: `
      <div class="card">
        <h2>سؤال جديد</h2>
        <p class="small muted">اكتب الواقعة بلا بيانات تُعرّف بك أو بغيرك. المنصة تدريبية، والسؤال يُعرض على مفتٍ متدرب ويُرصد أداؤه عليه.</p>
        <form id="fAsk">
          <label class="f" for="qTitle">عنوان مختصر للسؤال</label>
          <input id="qTitle" type="text" maxlength="90" placeholder="مثال: حكم بيع نقاط الولاء">
          <label class="f" for="qCat">باب السؤال</label>
          <select id="qCat">
            <option>عام</option><option>معاملات مالية</option><option>أحوال شخصية</option>
            <option>عبادات</option><option>أطعمة وأشربة</option><option>تقنية وبيانات</option>
          </select>
          <label class="f" for="qBody">نص السؤال</label>
          <textarea id="qBody" rows="7" placeholder="اكتب الواقعة، وما تحتاج بيانه، وصفة الأطراف إن لزم، بلا أسماء أو أرقام أو عناوين."></textarea>
          <label class="check">
            <input type="checkbox" id="qAck">
            <span>أقرّ بأن السؤال لا يحمل بيانات تُعرّف بي أو بغيري، وأن ما يُعرض منه مادة تدريبية، وأن فتوى المنصة لا تُغني عن الجهة المختصة. <b>وقد تُنشر الفتوى بلا اسمي وبصياغة عامة للسؤال.</b></span>
          </label>
          <div class="btn-row" style="margin-top:.8rem">
            <button class="btn" type="submit">إرسال السؤال</button>
            <a class="btn ghost" href="#/home">إلغاء</a>
          </div>
        </form>
      </div>`,
      mount() {
        document.getElementById("fAsk").addEventListener("submit", (e) => {
          e.preventDefault();
          try {
            const q = Store.createQuestion({
              title: document.getElementById("qTitle").value,
              body: document.getElementById("qBody").value,
              category: document.getElementById("qCat").value,
              privacyAck: document.getElementById("qAck").checked
            });
            UI.toast("أُرسل سؤالك، وستجد الفتوى هنا بعد اعتمادها.");
            go("question/" + q.id); render();
          } catch (err) { UI.toast(err.message); }
        });
      }
    };
  };

  V.myquestions = function (parts, ctx) {
    const u = ctx.user;
    const mine = Store.questions({ askerId: u.id });
    return `
    <div class="spread"><h1 style="margin:0">أسئلتي</h1><a class="btn" href="#/ask">سؤال جديد</a></div>
    <div class="list" style="margin-top:1rem">
      ${mine.length ? mine.map((q) => {
        const f = Store.fatwaFor(q.id);
        return `<a class="item" href="#/question/${q.id}">
          <div class="t">${UI.esc(q.title)}</div>
          <div class="m">${UI.statusBadge(q.status)} <span>${UI.fmtDate(q.createdAt, true)}</span>
            ${f && f.status === "sent" ? `<span class="badge done">الفتوى متاحة</span>` : ""}</div>
        </a>`;
      }).join("") : UI.emptyBox("لا أسئلة بعد.")}
    </div>`;
  };
})();
