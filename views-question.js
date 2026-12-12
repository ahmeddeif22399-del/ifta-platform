// views-question.js — صفحة السؤال والفتوى (قلب المنصة)
(function () {
  "use strict";
  const V = window.Views;
  const A = window.Actions = window.Actions || {};

  function fatwaBlock(f) {
    return `
      <div class="fatwa-sec"><b>الحكم</b><div class="v">${UI.esc(f.ruling)}</div></div>
      ${f.evidence ? `<div class="fatwa-sec"><b>المسوغات ووجه الاستدلال</b><div class="v">${UI.esc(f.evidence)}</div></div>` : ""}
      ${f.conditions ? `<div class="fatwa-sec"><b>القيود والشروط</b><div class="v">${UI.esc(f.conditions)}</div></div>` : ""}
      ${f.sources ? `<div class="fatwa-sec"><b>المصادر</b><div class="v">${UI.esc(f.sources)}</div></div>` : ""}
      ${f.level ? `<div class="fatwa-sec"><b>مستوى العرض</b><div class="v">${UI.esc(f.level)}</div></div>` : ""}`;
  }

  function timeline(q, f) {
    const steps = [
      ["وصل السؤال", q.createdAt],
      ["أُسند إلى مفتٍ", q.assignedAt],
      ["أُرسلت الفتوى للاعتماد", f && f.submittedAt],
      ["اعتُمدت وأُرسلت", f && f.sentAt]
    ].filter((s) => s[1]);
    return `<div class="kv small">${steps.map(([t, at]) => `<dt>${UI.esc(t)}</dt><dd>${UI.fmtDate(at, true)}</dd>`).join("")}</div>`;
  }

  V.question = function (parts, ctx) {
    const id = parts[0];
    const u = ctx.user;
    const q = Store.questionById(id);
    if (!q) return `<div class="card"><h2>السؤال غير موجود</h2><a class="btn" href="#/home">رجوع</a></div>`;
    if (u.role === "asker" && q.askerId !== u.id) {
      return `<div class="card"><h2>لا صلاحية</h2><p class="muted">هذا السؤال ليس لك.</p><a class="btn" href="#/myquestions">أسئلتي</a></div>`;
    }
    const f = Store.fatwaFor(q.id);
    const msgs = Store.messages(q.id);
    const sent = f && f.status === "sent";
    const canSeeDraft = u.role === "admin" || (f && f.muftiId === u.id);
    const isMufti = u.role === "mufti";
    const mineAsMufti = q.assignedTo === u.id;

    let head = `
      <div class="card">
        <div class="spread">
          <div>
            <h1 style="margin:0 0 .3rem">${UI.esc(q.title)}</h1>
            <div class="m small muted">${UI.statusBadge(q.status)} · ${UI.esc(q.category)} · ${UI.fmtDate(q.createdAt, true)}</div>
          </div>
          <div class="btn-row">
            <a class="btn ghost sm" href="#/home">رجوع</a>
          </div>
        </div>
        <div class="divider"></div>
        <div class="msg asker">
          <div class="who"><span>${UI.esc(q.askerName)}</span><span>${UI.esc(q.askerCode || "")}</span></div>
          <div class="body">${UI.esc(q.body)}</div>
        </div>
        <div class="small muted" style="margin-top:.6rem">مسار السؤال:</div>
        ${timeline(q, f)}
      </div>`;

    // ---- فتوى معتمدة/مرسلة ----
    let fatwaCard = "";
    if (sent) {
      fatwaCard = `
      <div class="card" style="margin-top:1rem">
        <div class="spread"><h2 style="margin:0">الفتوى</h2><span class="badge done">معتمدة</span></div>
        <div class="small muted" style="margin:.2rem 0 .7rem">المفتي: ${UI.esc(f.muftiName)}${f.approvedBy ? " · الاعتماد: " + UI.esc(f.approvedBy) : ""}</div>
        ${fatwaBlock(f)}
        ${(u.role === "observer" || u.role === "admin") ? `<div class="btn-row" style="margin-top:.8rem">
          <a class="btn ghost" href="#/observe/${f.id}">رصد الأداء على البطاقة</a>
        </div>` : ""}
      </div>`;
    } else if (f && canSeeDraft) {
      fatwaCard = `
      <div class="card" style="margin-top:1rem">
        <div class="spread"><h2 style="margin:0">مسودة الفتوى</h2>
          ${f.status === "pending_approval" ? `<span class="badge obs">بانتظار الاعتماد</span>` : `<span class="badge draft">مسودة</span>`}</div>
        ${f.status === "pending_approval" ? `<p class="small muted">أُرسلت للاعتماد ${UI.ago(f.submittedAt)}. لا تصل المستفتي إلا بعد اعتماد المدرب/الباحث.</p>` : ""}
        ${fatwaBlock(f)}
        ${f.notes ? `<div class="fatwa-sec"><b>ملاحظات للراصد</b><div class="v">${UI.esc(f.notes)}</div></div>` : ""}
      </div>`;
    }

    // ---- محرر المفتي ----
    let editor = "";
    if (isMufti && (!f || f.status !== "sent")) {
      const disabled = f && f.status === "pending_approval";
      editor = `
      <div class="card" style="margin-top:1rem">
        <h2>${f ? "تحرير الفتوى" : "كتابة الفتوى"}</h2>
        ${disabled ? `<div class="card tight" style="background:var(--amber-bg);border-color:#f0e0bb">الفتوى في طابور الاعتماد؛ لا تُعدَّل حتى يعيدها المدرب.</div>` : ""}
        <form id="fFatwa">
          <fieldset ${disabled ? "disabled" : ""}>
            <legend>عناصر الفتوى</legend>
            <label class="f" for="wRuling">الحكم</label>
            <textarea id="wRuling" rows="4" placeholder="الحكم المجرَّد في الواقعة، بلا حشو.">${UI.esc(f ? f.ruling : "")}</textarea>
            <label class="f" for="wEvidence">المسوغات ووجه الاستدلال</label>
            <textarea id="wEvidence" rows="4" placeholder="الدليل، ووجه الاستدلال به، وما يعارضه إن كان.">${UI.esc(f ? f.evidence : "")}</textarea>
            <label class="f" for="wCond">القيود والشروط</label>
            <textarea id="wCond" rows="3" placeholder="ما يتوقف عليه الحكم من شروط أو قيود.">${UI.esc(f ? f.conditions : "")}</textarea>
            <label class="f" for="wSources">المصادر</label>
            <textarea id="wSources" rows="3" placeholder="الفتوى أو القرار برقمه ورابطه، والمرجع وصفحته.">${UI.esc(f ? f.sources : "")}</textarea>
            <label class="f" for="wLevel">مستوى العرض</label>
            <select id="wLevel">
              ${["", "مبسَّط لغير المتخصص", "متوسط", "مؤصَّل للمتخصص"].map((x) => `<option value="${x}" ${f && f.level === x ? "selected" : ""}>${x || "— اختر —"}</option>`).join("")}
            </select>
            <label class="f" for="wNotes">ملاحظات للراصد (اختيارية)</label>
            <input id="wNotes" type="text" value="${UI.esc(f ? f.notes : "")}" placeholder="ما ينبغي أن ينتبه إليه الراصد في هذه الفتوى.">
          </fieldset>
          <div class="btn-row" style="margin-top:.8rem">
            <button class="btn ghost" type="button" data-act="saveDraft" ${disabled ? "disabled" : ""}>حفظ مسودة</button>
            <button class="btn" type="button" data-act="submitFatwa" ${disabled ? "disabled" : ""}>إرسال للاعتماد</button>
          </div>
          <p class="hint">الإرسال لا يبلغ المستفتي مباشرة: يمرّ على طابور اعتماد المدرب/الباحث أولًا، ثم يُرسل.</p>
        </form>
      </div>`;
    }

    // ---- اعتماد المدرب ----
    let approveBox = "";
    if (u.role === "admin") {
      if (f && f.status === "pending_approval") {
        approveBox = `
        <div class="card" style="margin-top:1rem">
          <h2>الاعتماد</h2>
          <p class="small muted">راجع الفتوى، ثم اعتمدها لتصل المستفتي، أو أعدها للمفتي بتعليق.</p>
          <label class="f" for="apNote">تعليق الإعادة (إن أعدتها)</label>
          <textarea id="apNote" rows="2" placeholder="ما يحتاج إصلاحًا قبل الإرسال."></textarea>
          <div class="btn-row" style="margin-top:.6rem">
            <button class="btn" type="button" data-act="approve">اعتماد وإرسال للمستفتي</button>
            <button class="btn danger" type="button" data-act="reject">إعادة للمفتي</button>
          </div>
        </div>`;
      } else if (f && f.status === "sent") {
        approveBox = `
        <div class="card" style="margin-top:1rem">
          <h2>بنك الفتاوى</h2>
          <p class="small muted">النشر يدوي وبمعاينة. اكتب صياغة عامة للسؤال؛ كلام السائل نفسه لا يُنشر أبدًا، ولا يُنشر أي حقل يخصه.</p>
          <label class="f" for="pTitle">عنوان الفتوى المنشورة</label>
          <input id="pTitle" type="text" placeholder="مثال: حكم بيع نقاط الولاء">
          <label class="f" for="pQuestion">السؤال بصياغة عامة (إلزامي — ٢٠ حرفًا على الأقل)</label>
          <textarea id="pQuestion" rows="3" placeholder="يُعاد صوغ الواقعة عمومًا بلا تفاصيل تعرّف بالسائل."></textarea>
          <div class="btn-row" style="margin-top:.6rem">
            <button class="btn" type="button" data-act="publishFatwa" data-fid="${f.id}">انشر في بنك الفتاوى</button>
            <button class="btn ghost" type="button" data-act="unpublishFatwa" data-fid="${f.id}">إلغاء النشر</button>
          </div>
          <p class="small muted">النسخة المنشورة مجمّدة؛ أي تعديل لاحق يتطلب إعادة نشر صريحة.</p>
        </div>`;
      } else if (!f) {
        approveBox = `
        <div class="card" style="margin-top:1rem">
          <h2>الإسناد</h2>
          <p class="small muted">لم تُكتب فتوى بعد. أسند السؤال إلى مفتٍ ليعمل عليه.</p>
          <div class="btn-row">
            ${Store.usersByRole("mufti").map((m) => `<button class="btn ghost sm" type="button" data-act="assign" data-id="${m.id}">إسناد إلى ${UI.esc(m.name)}</button>`).join("") || `<span class="muted small">لا حسابات مفتين بعد.</span>`}
          </div>
        </div>`;
      }
    }

    if (isMufti && !q.assignedTo) {
      head += `<div class="card tight" style="margin-top:1rem">
        <div class="spread"><span class="small muted">السؤال في الطابور العام.</span>
        <button class="btn sm" type="button" data-act="claim">أستلم هذا السؤال</button></div></div>`;
    }

    // ---- المتابعة ----
    const canFollow = u.role === "asker" ? q.askerId === u.id : true;
    const followBox = `
      <div class="card" style="margin-top:1rem">
        <h2>المتابعة</h2>
        <div class="thread">
          ${msgs.length ? msgs.map((m) => `
            <div class="msg ${m.fromRole === "asker" ? "asker" : m.fromRole === "mufti" ? "mufti" : "follow"}">
              <div class="who"><span>${UI.esc(m.fromName)}</span><span>${UI.esc(UI.ROLE[m.fromRole] || "")}</span><span>${UI.fmtDate(m.at, true)}</span></div>
              <div class="body">${UI.esc(m.text)}</div>
            </div>`).join("") : `<div class="muted small">لا رسائل متابعة بعد.</div>`}
        </div>
        ${canFollow ? `
        <div style="margin-top:.8rem">
          <textarea id="fuText" rows="3" placeholder="أضف استيضاحًا أو سؤالًا على الفتوى…"></textarea>
          <div class="btn-row" style="margin-top:.5rem">
            <button class="btn ghost" type="button" data-act="followup">إرسال المتابعة</button>
          </div>
        </div>` : ""}
      </div>`;

    const obsCount = f ? Store.observations({ fatwaId: f.id }).length : 0;
    const obsNote = (u.role === "admin" || u.role === "observer") && sent
      ? `<div class="card tight" style="margin-top:1rem"><div class="spread">
          <span class="small">بطاقات الرصد على هذه الفتوى: <b>${UI.ar(obsCount)}</b></span>
          <a class="btn ghost sm" href="#/observe/${f.id}">${obsCount ? "عرض/تعديل الرصد" : "ابدأ الرصد"}</a>
        </div></div>` : "";

    return head + fatwaCard + editor + approveBox + followBox + obsNote;
  };

  // ---- أحداث ----
  A.claim = function () {
    const id = location.hash.split("/").pop();
    const u = Store.current();
    Store.assignQuestion(id, u.id);
    UI.toast("أُسند السؤال إليك.");
    render();
  };
  A.assign = function (el) {
    const id = location.hash.split("/").pop();
    Store.assignQuestion(id, el.dataset.id);
    UI.toast("أُسند السؤال.");
    render();
  };
  A.saveDraft = function () { save(false); };
  A.submitFatwa = function () { save(true); };
  function save(send) {
    const id = location.hash.split("/").pop();
    const g = (x) => document.getElementById(x).value;
    try {
      Store.saveFatwa({
        questionId: id, ruling: g("wRuling"), evidence: g("wEvidence"), conditions: g("wCond"),
        sources: g("wSources"), level: g("wLevel"), notes: g("wNotes"), send
      });
      UI.toast(send ? "أُرسلت للاعتماد، ولا تصل المستفتي إلا بعده." : "حُفظت المسودة.");
      render();
    } catch (err) { UI.toast(err.message); }
  }
  A.approve = function () {
    const id = location.hash.split("/").pop();
    Store.approveFatwa(id, true);
    UI.toast("اعتُمدت الفتوى وأُرسلت للمستفتي.");
    render();
  };
  A.reject = function () {
    const id = location.hash.split("/").pop();
    const note = (document.getElementById("apNote") || {}).value || "";
    const f = Store.fatwaFor(id);
    if (f) { Store.addMessage(id, "أُعيدت الفتوى للمفتي: " + (note || "للمراجعة")); }
    Store.approveFatwa(id, false);
    UI.toast("أُعيدت للمفتي.");
    render();
  };
  A.publishFatwa = async function (el) {
    const fid = el.dataset.fid;
    const title = (document.getElementById("pTitle") || {}).value || "";
    const q = (document.getElementById("pQuestion") || {}).value || "";
    if (!window.Sync || !Sync.rpc) return UI.toast("المزامنة غير متاحة.");
    try {
      const r = await Sync.rpc("app_publish_fatwa", { p_fatwa_id: fid, p_title: title, p_public_question: q });
      UI.toast(r && r.republished ? "أُعيد النشر — النسخة " + UI.ar(r.version) + "." : "نُشرت الفتوى في بنك الفتاوى.", 5000);
    } catch (e) { UI.toast(e.message, 5000); }
  };
  A.unpublishFatwa = async function (el) {
    const fid = el.dataset.fid;
    if (!window.Sync || !Sync.rpc) return UI.toast("المزامنة غير متاحة.");
    try { await Sync.rpc("app_unpublish_fatwa", { p_fatwa_id: fid }); UI.toast("أُلغي النشر."); }
    catch (e) { UI.toast(e.message, 5000); }
  };
  A.followup = function () {
    const id = location.hash.split("/").pop();
    const t = document.getElementById("fuText");
    try { Store.addMessage(id, t.value); t.value = ""; UI.toast("أُرسلت المتابعة."); render(); }
    catch (err) { UI.toast(err.message); }
  };
})();
