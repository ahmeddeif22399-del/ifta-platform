// views-observe.js — بطاقة ملاحظة الأداء المهاري (٩٦ مؤشرًا، سلم ٠–٣)
(function () {
  "use strict";
  const V = window.Views;
  const A = window.Actions = window.Actions || {};

  function scopeIndicators(skills, unitNo) {
    // المؤشرات المشمولة: حسب نطاق الوحدة/المهمة، أو الكل
    if (!unitNo || unitNo === "all") return skills.flatMap((s) => s.indicators.map((i) => ({ ...i, skill: s.code, skillName: s.name })));
    const sc = window.DATA.skills.scope.find((x) => String(x.unit) === String(unitNo));
    if (!sc || !sc.skills || sc.skills === "—") return [];
    const codes = [];
    const m = sc.skills.match(/([٠-٩]+)\/([٠-٩]+)\s*–\s*([٠-٩]+)\/([٠-٩]+)/);
    if (m) {
      const AR = "٠١٢٣٤٥٦٧٨٩";
      const n = (s) => +String(s).replace(/[٠-٩]/g, (d) => AR.indexOf(d));
      const [d1, s1, d2, s2] = [n(m[1]), n(m[2]), n(m[3]), n(m[4])];
      if (d1 === d2) for (let k = s1; k <= s2; k++) codes.push(`${d1}/${k}`);
      else for (let d = d1; d <= d2; d++) codes.push(`${d}/1`);
    }
    const out = [];
    skills.forEach((s) => {
      const AR = "٠١٢٣٤٥٦٧٨٩";
      const s2 = s.code.replace(/[٠-٩]/g, (d) => AR.indexOf(d));
      if (codes.some((c) => c.replace(/[٠-٩]/g, (d) => AR.indexOf(d)) === s2)) {
        s.indicators.forEach((i) => out.push({ ...i, skill: s.code, skillName: s.name }));
      }
    });
    return out;
  }
  window.scopeIndicators = scopeIndicators;
  let currentScope = null;

  V.observe = function (parts, ctx) {
    const u = ctx.user;
    if (!["observer", "admin"].includes(u.role)) {
      return `<div class="card"><h2>هذه الصفحة للراصد والمدرب</h2><a class="btn" href="#/home">رجوع</a></div>`;
    }
    const fatwaId = parts[0];
    if (!fatwaId) {
      const fats = Store.fatwas().filter((f) => f.status === "sent");
      return `
        <div class="spread"><h1 style="margin:0">الرصد</h1><span class="small muted">بطاقة ملاحظة الأداء المهاري — ٧ مجالات، ٣٢ مهارة، ٩٦ مؤشرًا</span></div>
        <div class="list" style="margin-top:1rem">
          ${fats.length ? fats.map((f) => {
            const q = Store.questionById(f.questionId);
            const obs = Store.observations({ fatwaId: f.id });
            const mine = obs.find((o) => o.raterId === u.id);
            return `<a class="item" href="#/observe/${f.id}">
              <div class="t">${UI.esc(q ? q.title : "فتوى")}</div>
              <div class="m"><span>المفتي: ${UI.esc(f.muftiName)}</span>
                <span>${UI.fmtDate(f.sentAt, false)}</span>
                <span class="badge ${mine ? "done" : "wait"}">${mine ? "رصدتها: " + UI.ar(mine.raw) + "/" + UI.ar(mine.count * 3) : "لم تُرصد"}</span>
                ${obs.length > 1 ? `<span class="badge obs">${UI.ar(obs.length)} راصدين</span>` : ""}</div>
            </a>`;
          }).join("") : UI.emptyBox("لا فتاوى معتمدة بعد.")}
        </div>`;
    }

    const f = Store.fatwas().find((x) => x.id === fatwaId);
    if (!f) return `<div class="card"><h2>الفتوى غير موجودة</h2><a class="btn" href="#/observe">رجوع</a></div>`;
    const q = Store.questionById(f.questionId);
    const skills = window.DATA.skills.skills;
    const scale = window.DATA.skills.scale;
    const existing = Store.observations({ fatwaId: f.id }).find((o) => o.raterId === u.id);
    const unit = currentScope || (existing ? existing.scopeUnit : "9");
    const inds = scopeIndicators(skills, unit);
    const bySkill = {};
    inds.forEach((i) => { (bySkill[i.skill] = bySkill[i.skill] || []).push(i); });
    const R = (existing && existing.ratings) || {};
    const E = (existing && existing.evidence) || {};

    const html = `
      <div class="card">
        <div class="spread">
          <div>
            <h1 style="margin:0">بطاقة الرصد</h1>
            <div class="small muted">${UI.esc(q ? q.title : "")} · المفتي: ${UI.esc(f.muftiName)} · ${UI.fmtDate(f.sentAt, true)}</div>
          </div>
          <a class="btn ghost sm" href="#/observe">رجوع</a>
        </div>
        <div class="divider"></div>
        <details open><summary>نص الفتوى المرصودة</summary>
          <div class="inner">
            <div class="fatwa-sec"><b>الحكم</b><div class="v">${UI.esc(f.ruling)}</div></div>
            ${f.evidence ? `<div class="fatwa-sec"><b>المسوغات</b><div class="v">${UI.esc(f.evidence)}</div></div>` : ""}
            ${f.conditions ? `<div class="fatwa-sec"><b>القيود</b><div class="v">${UI.esc(f.conditions)}</div></div>` : ""}
            ${f.sources ? `<div class="fatwa-sec"><b>المصادر</b><div class="v">${UI.esc(f.sources)}</div></div>` : ""}
          </div>
        </details>
      </div>

      <div class="card" style="margin-top:1rem">
        <div class="spread">
          <h2 style="margin:0">نطاق الرصد</h2>
          <select id="scope" style="max-width:340px">
            ${window.DATA.skills.scope.filter((s) => s.n > 0).map((s) => `<option value="${s.unit}" ${String(s.unit) === String(unit) ? "selected" : ""}>الوحدة ${UI.ar(s.unit)} — ${UI.esc(s.title)} (${UI.ar(s.n)} مؤشرًا)</option>`).join("")}
            <option value="all" ${unit === "all" ? "selected" : ""}>كل المؤشرات (٩٦)</option>
          </select>
        </div>
        <p class="small muted" style="margin:.5rem 0 .5rem">تُستعمل البطاقة مهمةً بمهمة: تُرصد مؤشرات نطاق المهمة وحدها، والمؤشر الذي لم تُتح له الفرصة لا يُحسب.</p>
        <div class="legend">
          ${scale.map((s) => `<div><b>${UI.ar(s.level)}</b><span>${UI.esc(s.label)}</span><i>${UI.esc(s.meaning)}</i></div>`).join("")}
        </div>
      </div>

      <div class="card" style="margin-top:1rem" id="cardBody">
        ${Object.keys(bySkill).length ? Object.entries(bySkill).map(([code, list]) => {
          const sk = skills.find((s) => s.code === code);
          return `<div class="skillblock" style="margin-bottom:.8rem">
            <h4><span class="code">${UI.esc(code)}</span> — ${UI.esc(sk ? sk.name : "")}</h4>
            ${list.map((i) => `
              <div class="ind">
                <div class="txt">${UI.ar(i.no)}. ${UI.esc(i.text)}</div>
                <div class="gd">دليل الرصد: ${UI.esc(i.guide)}</div>
                <div class="levels" data-no="${i.no}">
                  ${[0, 1, 2, 3].map((lv) => `<label class="${R[i.no] === lv ? "sel" : ""}" title="${UI.esc(scale[lv].label)} — ${UI.esc(scale[lv].meaning)}"><input type="radio" name="lv-${i.no}" value="${lv}" ${R[i.no] === lv ? "checked" : ""}> ${UI.ar(lv)}</label>`).join("")}
                  <label class="na ${R[i.no] === "na" ? "sel" : ""}" title="لم تُتح الفرصة — لا تُحسب في الدرجة"><input type="radio" name="lv-${i.no}" value="na" ${R[i.no] === "na" ? "checked" : ""}> —</label>
                </div>
                <div class="ev"><input type="text" id="ev-${i.no}" value="${UI.esc(E[i.no] || "")}" placeholder="الدليل المسجَّل: ما كتبه المفتي أو موضع رجوعه…"></div>
              </div>`).join("")}
          </div>`;
        }).join("") : UI.emptyBox("هذا النطاق بلا مؤشرات.")}
      </div>

      <div class="card" style="margin-top:1rem">
        <div class="scorebox" id="liveScore">
          <div><b id="sRaw">٠</b><span>الدرجة الخام</span></div>
          <div><b id="sMax">٠</b><span>القصوى المتاحة</span></div>
          <div><b id="sW">٠٫٠٠</b><span>الدرجة الموزونة (١٠٠)</span></div>
          <div><b id="sDone">٠</b><span>مؤشرات رُصدت</span></div>
        </div>
        <label class="f" for="obsNotes">ملاحظات الراصد</label>
        <textarea id="obsNotes" rows="2" placeholder="ما ينبغي أن يُعرف عن سياق هذه المهمة.">${UI.esc(existing ? existing.notes || "" : "")}</textarea>
        <div class="btn-row" style="margin-top:.7rem">
          <button class="btn" type="button" data-act="saveObs">حفظ البطاقة</button>
          <span class="small muted" id="saveHint">${existing ? "محفوظة — آخر تعديل " + UI.fmtDate(existing.updatedAt, true) : "لم تُحفظ بعد"}</span>
        </div>
      </div>

      <div id="agreeBox"></div>`;

    return {
      html,
      mount(root) {
        const sel = document.getElementById("scope");
        if (sel) sel.addEventListener("change", () => { currentScope = sel.value; render(); });
        recompute();
        renderAgreement(f.id, root);
      }
    };
  };

  function renderAgreement(fatwaId, root) {
    const box = document.getElementById("agreeBox");
    if (!box) return;
    const obs = Store.observations({ fatwaId });
    if (obs.length < 2) {
      box.innerHTML = obs.length === 1
        ? `<div class="card tight" style="margin-top:1rem"><span class="small muted">بطاقة واحدة حتى الآن. اتفاق الراصدين يُحسب بعد رصد ثانٍ مستقل على الفتوى نفسها.</span></div>`
        : "";
      return;
    }
    const [a, b] = obs;
    const nos = Object.keys(a.ratings || {}).filter((n) => a.ratings[n] !== "na" && b.ratings && b.ratings[n] !== undefined && b.ratings[n] !== "na");
    const x = nos.map((n) => +a.ratings[n]);
    const y = nos.map((n) => +b.ratings[n]);
    const k = Stats.kappaWeighted(x, y, 4);
    const icc = Stats.icc21(nos.map((n, i) => [x[i], y[i]]));
    box.innerHTML = `
      <div class="card" style="margin-top:1rem">
        <h2>اتفاق الراصدين</h2>
        <p class="small muted">راصدان: ${UI.esc(a.raterName)} و${UI.esc(b.raterName)} — على ${UI.ar(nos.length)} مؤشرًا رُصدت عندهما.</p>
        <div class="tablewrap"><table>
          <thead><tr><th>المعامل</th><th class="num">القيمة</th><th>الدلالة</th></tr></thead>
          <tbody>
            <tr><td>كابا كوهين الموزون (خطي)</td><td class="num">${UI.num(k.kappa)}</td><td>${k.kappa >= 0.8 ? "اتفاق قوي" : k.kappa >= 0.6 ? "اتفاق مقبول" : "يحتاج إعادة تدريب"}</td></tr>
            <tr><td>نسبة الاتفاق الخام</td><td class="num">${UI.num(k.exact)}</td><td>تطابق تام بين التقديرين</td></tr>
            <tr><td>ICC(2,1) للدرجات</td><td class="num">${UI.num(icc.icc)}</td><td>اتفاق الدرجات الكلية</td></tr>
          </tbody>
        </table></div>
        <p class="small muted" style="margin-top:.6rem">إذا اختلف الراصدان بفارق مستويين أو أكثر في المؤشر نفسه، تُعاد المشاهدة ويُثبت قرار التقدير النهائي وسببه.</p>
      </div>`;
  }

  // أحداث: تحديد المستوى + الحساب الحي
  document.addEventListener("change", function (e) {
    const input = e.target;
    if (!(input.type === "radio" && input.name && input.name.startsWith("lv-"))) return;
    const wrap = input.closest(".levels");
    if (!wrap) return;
    wrap.querySelectorAll("label").forEach((l) => l.classList.toggle("sel", l.contains(input)));
    recompute();
  });

  function collect() {
    const ratings = {}, evidence = {};
    document.querySelectorAll(".levels").forEach((w) => {
      const no = w.dataset.no;
      const checked = w.querySelector("input:checked");
      if (checked) ratings[no] = checked.value === "na" ? "na" : +checked.value;
      const ev = document.getElementById("ev-" + no);
      if (ev && ev.value.trim()) evidence[no] = ev.value.trim();
    });
    return { ratings, evidence };
  }
  function recompute() {
    const { ratings } = collect();
    const vals = Object.values(ratings).filter((v) => v !== "na");
    const raw = vals.reduce((a, b) => a + b, 0);
    const max = vals.length * 3;
    const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    set("sRaw", UI.ar(raw)); set("sMax", UI.ar(max));
    set("sW", max ? UI.ar(Stats.round((raw / max) * 100, 2)) : "٠");
    set("sDone", UI.ar(vals.length) + " / " + UI.ar(document.querySelectorAll(".levels").length));
  }
  window.recomputeObs = recompute;

  A.saveObs = function () {
    const fatwaId = location.hash.split("/").pop();
    const { ratings, evidence } = collect();
    const scope = (document.getElementById("scope") || {}).value || "all";
    const notes = (document.getElementById("obsNotes") || {}).value || "";
    try {
      Store.saveObservation({ fatwaId, scopeUnit: scope, ratings, evidence, notes });
      UI.toast("حُفظت البطاقة.");
      render();
    } catch (err) { UI.toast(err.message); }
  };
})();
