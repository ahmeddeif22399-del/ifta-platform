// views-tools.js — صفحة «أدوات مساعدة»: أدوات خارجية تخدم خطوات عمل الفتوى
(function () {
  "use strict";
  const V = window.Views;

  const TOOLS = [
    {
      name: "Perplexity",
      url: "https://www.perplexity.ai/",
      ar: "بحث يرجّع المصادر، للتحقق من الأقوال",
      line: "تسأل فيه عبارة محددة فيرجّع خلاصة مع روابط ما استند إليه، فتفتح الأصل وتتأكد بنفسك.",
      step: "التحقق من الأقوال والوقائع قبل تحرير الفتوى"
    },
    {
      name: "Google Scholar",
      url: "https://scholar.google.com/",
      ar: "أصل المقالات والأبحاث المحكّمة",
      line: "البحث في الأبحاث والمقالات المحكّمة، والوصول إلى النص الأصلي بدل النقل عن واسطة.",
      step: "العودة إلى الأصل العلمي عند بناء المسوغات"
    },
    {
      name: "Consensus",
      url: "https://consensus.app/",
      ar: "ملخصات لأبحاث محكّمة في سؤال واحد",
      line: "تكتب سؤالًا واحدًا فيرجّع خلاصات أبحاث محكّمة، لتعرف ما تقوله الدراسات قبل أن تكتب.",
      step: "مسح سريع لما تقوله الأبحاث في المسألة"
    },
    {
      name: "ChatGPT",
      url: "https://chatgpt.com/",
      ar: "صياغة وتحرير",
      line: "يعيد ترتيب الصياغة وتقصيرها وتوضيحها، بعد أن يكون الحكم قد ثبت عندك.",
      step: "تحرير الصياغة بعد ثبوت الحكم"
    },
    {
      name: "Claude",
      url: "https://claude.ai/",
      ar: "قراءة نص طويل وتلخيصه",
      line: "يرفع له نص طويل فيرجّع خلاصة ونقاطًا، مفيد في مراجعة مسودة أو نص مصدر قبل الاعتماد عليه.",
      step: "تلخيص نص طويل ومراجعة المسودة"
    },
    {
      name: "DeepL",
      url: "https://www.deepl.com/translator",
      ar: "ترجمة دقيقة",
      line: "ترجمة نص أجنبي إلى العربية أو العكس، تُراجَع بعدها بالعين ولا تُنقل كما هي.",
      step: "ترجمة المصادر الأجنبية أو عرض الفتوى لغير الناطقين"
    }
  ];

  V.tools = function () {
    return {
      html: `
      <div class="card hero">
        <h1>${UI.esc(I18N.t("tools.title"))}</h1>
        <p class="small">${UI.esc(I18N.t("tools.sub"))}</p>
      </div>

      <div class="card tight" style="margin-top:1rem;background:var(--sand-2);border-color:var(--line)">
        <p class="small" style="margin:0"><b>${UI.esc(I18N.t("tools.warn"))}</b> ${UI.esc(I18N.t("tools.warn.note"))}</p>
      </div>

      <div class="grid cols-2" style="margin-top:1rem;gap:.8rem">
        ${TOOLS.map((t) => `
          <div class="card" style="display:flex;flex-direction:column;gap:.45rem">
            <div class="spread" style="align-items:baseline;gap:.5rem">
              <h3 style="margin:0">${UI.esc(t.ar)}</h3>
              <span class="tag" style="direction:ltr">${UI.esc(t.name)}</span>
            </div>
            <p class="small muted" style="margin:0">${UI.esc(t.line)}</p>
            <p class="small" style="margin:0"><b>${UI.esc(I18N.t("tools.step"))}</b> ${UI.esc(t.step)}</p>
            <p class="small" style="margin:.2rem 0 0;color:var(--gold)">${UI.esc(I18N.t("tools.warn"))}</p>
            <div class="btn-row" style="margin-top:.4rem">
              <a class="btn ghost sm" href="${t.url}" target="_blank" rel="noopener noreferrer">${UI.esc(I18N.t("tools.open"))} ${UI.esc(t.name)} ↗</a>
            </div>
          </div>`).join("")}
      </div>

      <div class="card tight" style="margin-top:1rem">
        <p class="small muted" style="margin:0">${UI.esc(I18N.t("tools.privacy"))}</p>
      </div>`
    };
  };
})();
