// views-bank.js — بنك الفتاوى المنشورة: صفحة عامة للقراءة فقط، بلا تسجيل
(function () {
  "use strict";
  const V = window.Views;

  function esc(s) { return UI.esc(s == null ? "" : String(s)); }

  async function fetchFatwas(query) {
    const cfg = (window.APP_CONFIG || {}).supabase || {};
    if (!cfg.url || !cfg.anonKey) return [];
    const res = await fetch(cfg.url.replace(/\/$/, "") + "/rest/v1/rpc/app_public_fatwas", {
      method: "POST",
      headers: { apikey: cfg.anonKey, Authorization: "Bearer " + cfg.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ p_query: query || null, p_limit: 100 })
    });
    if (!res.ok) throw new Error("تعذر تحميل الفتاوى (" + res.status + ")");
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  }

  function card(f) {
    return `
      <article class="card" style="margin-top:.8rem">
        <div class="spread" style="align-items:baseline;gap:.5rem;flex-wrap:wrap">
          <h3 style="margin:0">${esc(f.title)}</h3>
          <span class="tag">${esc(f.category || "عام")}</span>
        </div>
        <p class="small muted" style="margin:.4rem 0 .2rem"><b>${UI.esc(I18N.t("bank.question"))}:</b> ${esc(f.question)}</p>
        <div class="fatwa-sec"><span class="k">${UI.esc(I18N.t("bank.ruling"))}</span><div class="v">${esc(f.ruling)}</div></div>
        ${f.evidence ? `<div class="fatwa-sec"><span class="k">${UI.esc(I18N.t("bank.evidence"))}</span><div class="v">${esc(f.evidence)}</div></div>` : ""}
        ${f.conditions ? `<div class="fatwa-sec"><span class="k">${UI.esc(I18N.t("bank.conditions"))}</span><div class="v">${esc(f.conditions)}</div></div>` : ""}
        ${f.sources ? `<div class="fatwa-sec"><span class="k">${UI.esc(I18N.t("bank.sources"))}</span><div class="v">${esc(f.sources)}</div></div>` : ""}
        <p class="small muted" style="margin:.5rem 0 0">
          ${f.mufti ? I18N.t("bank.mufti") + ": " + esc(f.mufti) + " · " : ""}
          ${f.level ? esc(f.level) + " · " : ""}
          ${UI.fmtDate(f.published_at, false)}
        </p>
      </article>`;
  }

  V.bank = function () {
    return {
      html: `
      <div class="card hero">
        <h1>${UI.esc(I18N.t("bank.title"))}</h1>
        <p class="small">${UI.esc(I18N.t("bank.sub"))}</p>
      </div>
      <div class="card" style="margin-top:1rem">
        <label class="f" for="bankQ">${UI.esc(I18N.t("bank.search"))}</label>
        <div class="btn-row" style="gap:.5rem">
          <input id="bankQ" type="search" placeholder="${UI.esc(I18N.t("bank.placeholder"))}" style="flex:1;min-width:200px">
          <button class="btn" type="button" id="bankGo">${UI.esc(I18N.t("action.search"))}</button>
        </div>
        <p class="small muted" style="margin:.5rem 0 0">الأداة تساعد، والفتوى للمفتي. هذه الصفحة للقراءة فقط ولا تحتوي أي بيانات عن السائلين.</p>
      </div>
      <div id="bankList" style="margin-top:.6rem"><div class="card tight"><span class="small muted">${UI.esc(I18N.t("bank.loading"))}</span></div></div>`,
      mount() {
        const list = document.getElementById("bankList");
        const input = document.getElementById("bankQ");
        const run = async () => {
          list.innerHTML = `<div class="card tight"><span class="small muted">${UI.esc(I18N.t("bank.loading"))}</span></div>`;
          try {
            const rows = await fetchFatwas(input.value.trim());
            list.innerHTML = rows.length
              ? `<p class="small muted">${UI.ar(rows.length)} ${UI.esc(I18N.t("bank.count"))}</p>` + rows.map(card).join("")
              : `<div class="card tight"><span class="small muted">${UI.esc(I18N.t("bank.empty"))}</span></div>`;
          } catch (e) {
            list.innerHTML = `<div class="card tight"><span class="small muted">${esc(e.message)}</span></div>`;
          }
        };
        document.getElementById("bankGo").addEventListener("click", run);
        input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); run(); } });
        run();
      }
    };
  };
})();
