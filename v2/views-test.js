// views-test.js — محرك الاختبار (١٣٢ مفردة، ٢٠٤ درجة)
(function () {
  "use strict";
  const V = window.Views;
  const A = window.Actions = window.Actions || {};
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const toEn = (s) => String(s).replace(/[٠-٩]/g, (d) => AR.indexOf(d));

  function norm(s) {
    return String(s || "").replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[^\u0621-\u064A0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  }
  function similar(a, b) {
    a = norm(a); b = norm(b);
    if (!a || !b) return 0;
    if (a === b) return 1;
    const A2 = a.split(" "), B2 = b.split(" ");
    const setB = new Set(B2);
    let hit = 0;
    A2.forEach((w) => { if (setB.has(w)) hit++; });
    return hit / Math.max(A2.length, B2.length);
  }

  let run = null; // {phase, order, idx, answers, endsAt, timerId}

  function shuffle(arr, seedStr) {
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function fmtTime(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(s / 60), r = s % 60;
    return UI.ar(String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0"));
  }

  V.test = function (parts, ctx) {
    const phase = parts[0] === "post" ? "post" : "pre";
    const u = ctx.user;
    const prev = Store.tests({ userId: u.id, phase })[0];
    const items = window.DATA.test.items;
    if (prev) {
      return `<div class="card">
        <h2>أديت الاختبار ${phase === "pre" ? "القبلي" : "البعدي"} من قبل</h2>
        <p class="small muted">${UI.fmtDate(prev.submittedAt, true)} — الدرجة الموضوعية: ${UI.ar(prev.objectiveScore || 0)} من ٩٦.</p>
        <a class="btn" href="#/training">رجوع</a></div>`;
    }
    const minutes = Store.settings().testMinutes || 90;
    return {
      html: `
      <div class="card hero">
        <h1>الاختبار ${phase === "pre" ? "القبلي" : "البعدي"}</h1>
        <p class="small">١٣٢ مفردة: ٩٦ موضوعية (٣٢ اختيار من متعدد، ٣٢ صواب وخطأ، ٣٢ إكمال)، و١٢ موقفًا تحليليًّا × ٣ أسئلة. الدرجة العظمى ٢٠٤.</p>
      </div>
      <div class="card" style="margin-top:1rem">
        <h2>قبل أن تبدأ</h2>
        <ul class="small" style="padding-inline-start:1.2rem">
          <li>الزمن ${UI.ar(minutes)} دقيقة، ويبدأ العدّ من لحظة الضغط على «ابدأ».</li>
          <li>لا رجوع إلى مفردة بعد تجاوزها، والترتيب مختلف بين القبلي والبعدي.</li>
          <li>تُحفظ إجاباتك كما وردت قبل التصحيح، ويُسجَّل وقت البدء والانتهاء.</li>
          <li>المفردات الموضوعية تُصحح آليًّا، والمواقف تُقدَّر بسلّم تحليلي من ثلاث درجات.</li>
        </ul>
        <button class="btn" type="button" data-act="startTest" data-phase="${phase}">ابدأ الاختبار</button>
      </div>`,
      mount() { }
    };
  };

  A.startTest = function (el) {
    const phase = el.dataset.phase;
    const u = Store.current();
    const items = window.DATA.test.items;
    const order = shuffle(items.map((x) => x.n), u.id + phase);
    run = { phase, order, idx: 0, answers: {}, endsAt: Date.now() + (Store.settings().testMinutes || 90) * 60000 };
    renderItem();
    run.timerId = setInterval(() => {
      const left = run.endsAt - Date.now();
      const t = document.getElementById("timer");
      if (t) { t.textContent = fmtTime(left); t.classList.toggle("low", left < 5 * 60000); }
      if (left <= 0) { clearInterval(run.timerId); submitTest(true); }
    }, 1000);
  };

  function renderItem() {
    const app = document.getElementById("app");
    const item = window.DATA.test.items.find((x) => x.n === run.order[run.idx]);
    const total = run.order.length;
    const val = run.answers[item.n] || {};
    let body = "";
    if (item.n <= 32) {
      body = item.options.map((o) => `
        <label class="opt ${val.pick === o.k ? "sel" : ""}">
          <input type="radio" name="opt" value="${UI.esc(o.k)}" ${val.pick === o.k ? "checked" : ""}>
          <span>(${UI.esc(o.k)}) ${UI.esc(o.t)}</span></label>`).join("");
    } else if (item.n <= 64) {
      body = `
        <label class="opt ${val.pick === "ص" ? "sel" : ""}"><input type="radio" name="opt" value="ص" ${val.pick === "ص" ? "checked" : ""}><span>صحيحة</span></label>
        <label class="opt ${val.pick === "خ" ? "sel" : ""}"><input type="radio" name="opt" value="خ" ${val.pick === "خ" ? "checked" : ""}><span>خاطئة</span></label>
        <label class="f" for="corr">التصحيح (إن كانت خاطئة)</label>
        <input id="corr" type="text" value="${UI.esc(val.corr || "")}" placeholder="اكتب العبارة الصحيحة">`;
    } else if (item.n <= 96) {
      body = `<label class="f" for="comp">ما يتم به المعنى</label>
        <input id="comp" type="text" value="${UI.esc(val.comp || "")}" placeholder="اكتب الإجابة">`;
    } else {
      body = `
        <div class="card tight" style="background:var(--sand);border-color:var(--line)">
          <b>الموقف ${UI.esc(item.scenario)}</b>
          <p style="margin:.4rem 0 0">${UI.esc(item.scenarioText || "")}</p>
        </div>
        <div style="margin-top:.6rem;font-weight:700">${UI.esc(item.stem)}</div>
        <label class="f" for="scen">إجابتك (تُقدَّر بسلّم تحليلي من ثلاث درجات)</label>
        <textarea id="scen" rows="6">${UI.esc(val.scen || "")}</textarea>`;
    }
    app.innerHTML = `
      <div class="card" data-n="${item.n}">
        <div class="qmeta">
          <span>المفردة ${UI.ar(item.n)} — ${UI.ar(run.idx + 1)} من ${UI.ar(total)}</span>
          <span class="timer" id="timer">${fmtTime(run.endsAt - Date.now())}</span>
        </div>
        <div class="progress" style="margin:.6rem 0 1rem"><i style="width:${((run.idx) / total) * 100}%"></i></div>
        ${item.n > 96 ? "" : `<div style="font-weight:700;margin-bottom:.6rem">${UI.esc(item.stem)}</div>`}
        ${body}
        <div class="btn-row" style="margin-top:1rem">
          <button class="btn" type="button" data-act="nextItem">${run.idx + 1 === total ? "إنهاء وتسليم" : "التالي"}</button>
          <button class="btn ghost" type="button" data-act="abortTest">إلغاء</button>
        </div>
        <div class="dots">${run.order.map((n, i) => `<span class="${i < run.idx ? "done" : ""} ${i === run.idx ? "cur" : ""}">${UI.ar(n)}</span>`).join("")}</div>
      </div>`;
  }

  function capture() {
    const item = window.DATA.test.items.find((x) => x.n === run.order[run.idx]);
    const v = {};
    if (item.n <= 64) {
      const p = document.querySelector('input[name="opt"]:checked');
      v.pick = p ? p.value : null;
      if (item.n > 32) { const c = document.getElementById("corr"); v.corr = c ? c.value : ""; }
    } else if (item.n <= 96) {
      const c = document.getElementById("comp"); v.comp = c ? c.value : "";
    } else {
      const c = document.getElementById("scen"); v.scen = c ? c.value : "";
    }
    run.answers[item.n] = v;
  }

  A.nextItem = function () {
    capture();
    if (run.idx + 1 >= run.order.length) return submitTest(false);
    run.idx++;
    renderItem();
  };
  A.abortTest = function () {
    if (!confirm("إلغاء الاختبار؟ لن تُحفظ إجاباتك.")) return;
    clearInterval(run.timerId); run = null; go("training"); render();
  };

  function grade() {
    const key = window.DATA.test.key;
    let obj = 0, details = [];
    for (let n = 1; n <= 96; n++) {
      const a = run.answers[n] || {};
      const k = key[String(n)] || "";
      let ok = false;
      if (n <= 32) {
        const letter = (k.match(/\((.)\)/) || [])[1];
        ok = a.pick && letter && a.pick === letter;
      } else if (n <= 64) {
        const letter = (k.match(/\((.)\)/) || [])[1];
        ok = a.pick && letter && a.pick === letter;
        if (ok && letter === "خ" && !(a.corr || "").trim()) ok = false; // لا درجة بلا تصحيح
      } else {
        const expected = k.replace(/^\((.*)\)$/s, "$1");
        ok = similar(a.comp, expected) >= 0.7;
      }
      if (ok) obj++;
      details.push({ n, ok, given: a });
    }
    return { obj, details };
  }

  function submitTest(auto) {
    clearInterval(run.timerId);
    const { obj } = grade();
    Store.saveTest({ phase: run.phase, answers: run.answers, objectiveScore: obj, total: obj, startedAt: new Date(run.endsAt - (Store.settings().testMinutes || 90) * 60000).toISOString() });
    const phase = run.phase; run = null;
    document.getElementById("app").innerHTML = `
      <div class="card hero">
        <h1>تم تسليم الاختبار ${phase === "pre" ? "القبلي" : "البعدي"}${auto ? " (انتهى الزمن)" : ""}</h1>
        <p>الدرجة الموضوعية: <b>${UI.ar(obj)}</b> من ٩٦.</p>
        <p class="small muted">تُضاف درجات المواقف الاثني عشر (١٠٨ درجات) بعد تقديرها بسلّم التحليل، فتصير الدرجة العظمى ٢٠٤.</p>
        <a class="btn" href="#/training">رجوع إلى البرنامج</a>
      </div>`;
  }
})();
