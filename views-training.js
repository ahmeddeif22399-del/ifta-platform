// views-training.js — البرنامج التدريبي: الوحدات والجلسات
(function () {
  "use strict";
  const V = window.Views;
  const A = window.Actions = window.Actions || {};

  function renderField(f) {
    const label = f.label;
    const lines = f.lines.filter(Boolean);
    if (!lines.length) return "";
    const numbered = lines.every((l) => /^[٠-٩]+[).]/.test(l));
    const bullets = lines.every((l) => /^[•\-]/.test(l));
    let body;
    if (numbered) body = `<ol style="margin:.2rem 0;padding-inline-start:1.2rem">${lines.map((l) => `<li>${UI.esc(l.replace(/^[٠-٩]+[).]\s*/, ""))}</li>`).join("")}</ol>`;
    else if (bullets) body = `<ul style="margin:.2rem 0;padding-inline-start:1.2rem">${lines.map((l) => `<li>${UI.esc(l.replace(/^[•\-]\s*/, ""))}</li>`).join("")}</ul>`;
    else body = lines.map((l) => `<p style="margin:.25rem 0">${UI.esc(l)}</p>`).join("");
    return `<details ${["المادة العلمية", "النشاط التطبيقي على المنصة", "المهمة المسلَّمة", "الأهداف الإجرائية (ستة)"].includes(label) ? "open" : ""}>
      <summary>${UI.esc(label)}</summary><div class="inner">${body}</div></details>`;
  }

  V.training = function (parts, ctx) {
    const units = window.DATA.program.units;
    const sessions = window.DATA.program.sessions;
    return `
      <div class="card hero">
        <h1>البرنامج التدريبي</h1>
        <p class="small">${UI.ar(units.length)} وحدات، ${UI.ar(sessions.length)} جلسة، ${UI.ar(80)} ساعة تدريبية — عشرون أسبوعًا ثم أسبوعان للاختبار وتسليم ملفات الإنجاز.</p>
        <p class="small muted">المحتوى منقول من «البرنامج ودليل المدرب والمتدرب» المعتمد، والصفحة تحمل الحقول الأربعة عشر لكل جلسة.</p>
      </div>
      <div class="grid cols-2" style="margin-top:1rem">
        ${units.map((un) => {
          const ss = sessions.filter((s) => s.unit === un.no);
          return `<a class="item" href="#/unit/${un.no}">
            <div class="t">الوحدة ${UI.ar(un.no)} — ${UI.esc(un.title)}</div>
            <div class="m"><span>${UI.ar(ss.length)} جلسة</span>${un.hours ? `<span>${UI.ar(un.hours)} ساعة</span>` : ""}
              <span>${UI.esc(ss.map((s) => s.code).join(" · "))}</span></div>
          </a>`;
        }).join("")}
      </div>
      <div class="card" style="margin-top:1rem">
        <h2>الاختبار</h2>
        <p class="small muted">١٣٢ مفردة: ٩٦ موضوعية تُصحح آليًّا، و٣٦ سؤالًا فرعيًّا في ١٢ موقفًا تُقدَّر بسلّم تحليلي. الدرجة العظمى ٢٠٤.</p>
        <div class="btn-row">
          <a class="btn" href="#/test/pre">الاختبار القبلي</a>
          <a class="btn ghost" href="#/test/post">الاختبار البعدي</a>
        </div>
      </div>`;
  };

  V.unit = function (parts) {
    const no = +parts[0];
    const un = window.DATA.program.units.find((x) => x.no === no);
    if (!un) return `<div class="card"><h2>الوحدة غير موجودة</h2></div>`;
    const ss = window.DATA.program.sessions.filter((s) => s.unit === no);
    return `
      <div class="spread"><h1 style="margin:0">الوحدة ${UI.ar(no)} — ${UI.esc(un.title)}</h1>
        <a class="btn ghost sm" href="#/training">رجوع</a></div>
      ${un.meta ? `<p class="small muted">${UI.esc(un.meta)}</p>` : ""}
      ${un.intro ? `<div class="card" style="margin-top:1rem"><h2>مقدمة الوحدة</h2><p style="margin:0">${UI.esc(un.intro)}</p></div>` : ""}
      ${un.objectives && un.objectives.length ? `<div class="card" style="margin-top:1rem"><h2>أهداف الوحدة العامة</h2>
        <ul style="margin:0;padding-inline-start:1.2rem">${un.objectives.map((o) => `<li>${UI.esc(o)}</li>`).join("")}</ul></div>` : ""}
      <div class="section-title"><h2>جلسات الوحدة</h2><div class="rule"></div></div>
      <div class="list">
        ${ss.map((s) => `<a class="item" href="#/session/${s.code}">
          <div class="t">${UI.esc(s.code)} — ${UI.esc(s.title)}</div>
          <div class="m"><span>المهارة: ${UI.esc(s.skill || "تأسيسية")}</span><span>${UI.esc(s.availability || "")}</span></div>
        </a>`).join("")}
      </div>`;
  };

  V.session = function (parts, ctx) {
    const code = decodeURIComponent(parts[0]);
    const s = window.DATA.program.sessions.find((x) => x.code === code);
    if (!s) return `<div class="card"><h2>الجلسة غير موجودة</h2><a class="btn" href="#/training">رجوع</a></div>`;
    const u = ctx.user;
    const mine = Store.submissions({ sessionCode: code, userId: u.id })[0];
    const sc = Store.selfchecks({ sessionCode: code, userId: u.id })[0];
    const fields = s.fields.filter((f) => !["التقويم الذاتي الفوري", "الواجب"].includes(f.label));
    return `
      <div class="spread">
        <div><h1 style="margin:0">${UI.esc(s.code)} — ${UI.esc(s.title)}</h1>
          <div class="small muted">الوحدة ${UI.ar(s.unit)} · المهارة: ${UI.esc(s.skill || "تأسيسية")} · ${UI.esc(s.availability || "")}</div></div>
        <a class="btn ghost sm" href="#/unit/${s.unit}">الوحدة</a>
      </div>
      <div class="card" style="margin-top:1rem">
        ${fields.map(renderField).join("")}
      </div>

      <div class="card" style="margin-top:1rem">
        <h2>التقويم الذاتي الفوري</h2>
        <p class="small muted">ثلاثة أسئلة من مادة الجلسة، تُصحح فورًا، ولا تدخل الدرجة.</p>
        ${sc ? `<p class="small">أجبت من قبل: ${UI.ar(sc.score)} من ${UI.ar(sc.total)} — ${UI.fmtDate(sc.at, true)}</p>` : ""}
        <div id="quiz">${s.selfCheck.map((q, qi) => `
          <div class="card tight" style="margin-bottom:.6rem" data-q="${qi}">
            <div style="font-weight:700">${UI.esc(q.text)}</div>
            ${q.options.map((o) => `<label class="opt"><input type="radio" name="q${qi}" value="${UI.esc(o.k)}"><span>(${UI.esc(o.k)}) ${UI.esc(o.t)}</span></label>`).join("")}
            <div class="feedback small" style="margin-top:.4rem"></div>
          </div>`).join("")}
        </div>
        <button class="btn" type="button" data-act="checkQuiz" data-code="${UI.esc(code)}">تحقق من الإجابات</button>
      </div>

      <div class="card" style="margin-top:1rem">
        <h2>التسليم</h2>
        ${mine ? `<div class="card tight" style="background:var(--ok-bg);border-color:#cfe6da">
          <b>سلّمت هذه الجلسة</b> — ${UI.fmtDate(mine.at, true)}
          ${mine.feedback ? `<div class="small" style="margin-top:.4rem">تغذية المدرب: ${UI.esc(mine.feedback)}</div>` : `<div class="small muted">بانتظار تصحيح المدرب.</div>`}
        </div>` : ""}
        <form id="fSubmit">
          <label class="f" for="sbText">المخرج</label>
          <textarea id="sbText" rows="5" placeholder="اكتب المخرج المطلوب في هذه الجلسة، أو اكتب ما يشير إلى الملف المرفق."></textarea>
          <label class="f" for="sbFile">ملف المخرج (اختياري، حتى ٢ ميجابايت)</label>
          <input id="sbFile" type="file" accept=".pdf,.docx,.txt,.csv,.png,.jpg">
          <label class="check"><input type="checkbox" id="sbAck">
            <span>أقرّ بأن المخرج من عملي، وأن ما بُني على أداة ذكاء اصطناعي أُرفق معه الأمر الذي كتبته والمخرج كما ورد وموضع التحقق منه وما عدّلته فيه.</span></label>
          <div class="btn-row"><button class="btn" type="submit">تسليم</button></div>
        </form>
      </div>`;
  };

  A.checkQuiz = function (el) {
    const code = el.dataset.code;
    const s = window.DATA.program.sessions.find((x) => x.code === code);
    let score = 0;
    const answers = {};
    s.selfCheck.forEach((q, qi) => {
      const box = document.querySelector(`[data-q="${qi}"]`);
      const picked = box.querySelector("input:checked");
      const fb = box.querySelector(".feedback");
      answers[qi] = picked ? picked.value : null;
      if (picked && picked.value === q.answer) { score++; fb.innerHTML = `<span style="color:var(--ok)">صحيح.</span>`; }
      else fb.innerHTML = `<span style="color:var(--red)">الصحيح: (${UI.esc(q.answer)})</span>`;
    });
    Store.saveSelfCheck({ sessionCode: code, answers, score, total: s.selfCheck.length });
    UI.toast("نتيجتك: " + score + " من " + s.selfCheck.length);
  };

  document.addEventListener("submit", (e) => {
    if (e.target.id !== "fSubmit") return;
    e.preventDefault();
    const code = decodeURIComponent(location.hash.split("/").pop());
    const fileInput = document.getElementById("sbFile");
    const file = fileInput.files[0];
    const doSave = (data) => {
      try {
        Store.saveSubmission({
          sessionCode: code, text: document.getElementById("sbText").value,
          fileName: file ? file.name : null, fileSize: file ? file.size : null, fileData: data,
          ack: document.getElementById("sbAck").checked
        });
        UI.toast("سُلّمت الجلسة."); render();
      } catch (err) { UI.toast(err.message); }
    };
    if (file) {
      if (file.size > 2 * 1024 * 1024) return UI.toast("الملف أكبر من ٢ ميجابايت. ارفع ملفًا أصغر أو اكتب المخرج نصًّا.");
      const r = new FileReader();
      r.onload = () => doSave(r.result);
      r.readAsDataURL(file);
    } else doSave(null);
  });
})();
