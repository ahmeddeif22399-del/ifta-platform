// views-auth.js — التهيئة والدخول والتسجيل
(function () {
  "use strict";
  const V = window.Views;
  const A = (window.Actions = window.Actions || {});

  V.setup = function () {
    if (Store.users().length) { go("login"); return null; }
    return {
      html: `
      <div class="card hero">
        <h1>${UI.esc(I18N.t("app.name"))}</h1>
        <p class="small" style="max-width:60ch">${UI.esc(window.APP_CONFIG.orgSub)}</p>
      </div>
      <div class="card stack" style="margin-top:1rem">
        <h2>${UI.esc(I18N.t("setup.title"))}</h2>
        <p class="muted">${UI.esc(I18N.t("setup.note"))}</p>
        <form id="fSetup">
          <label class="f" for="sName">${UI.esc(I18N.t("setup.name"))}</label>
          <input id="sName" type="text" autocomplete="name" placeholder="أحمد ضيف السيد ضيف">
          <label class="f" for="sEmail">البريد الإلكتروني</label>
          <input id="sEmail" type="email" autocomplete="email" placeholder="name@example.com">
          <label class="f" for="sPass">كلمة المرور (٨ أحرف على الأقل)</label>
          <input id="sPass" type="password" autocomplete="new-password">
          <label class="f" for="sPass2">تأكيد كلمة المرور</label>
          <input id="sPass2" type="password" autocomplete="new-password">
          <div class="btn-row" style="margin-top:1rem"><button class="btn" type="submit">${UI.esc(I18N.t("setup.create"))}</button></div>
        </form>
      </div>`,
      mount() {
        document.getElementById("fSetup").addEventListener("submit", async (e) => {
          e.preventDefault();
          const name = document.getElementById("sName").value.trim();
          const email = document.getElementById("sEmail").value.trim();
          const p1 = document.getElementById("sPass").value;
          const p2 = document.getElementById("sPass2").value;
          if (p1 !== p2) return UI.toast("كلمتا المرور غير متطابقتين.");
          try {
            await Store.register({ name, email, password: p1, role: "admin" });
            UI.toast("تم إنشاء حساب المدرب.");
            go("home"); render();
          } catch (err) { UI.toast(err.message); }
        });
      }
    };
  };

  V.login = function () {
    return {
      html: `
      <div class="grid cols-2" style="align-items:start">
        <div class="card hero">
          <h1>${UI.esc(I18N.t("app.name"))}</h1>
          <p>${UI.esc(I18N.t("app.sub"))}</p>
          <p class="small muted">منصة إفتاء تدريبية: يسأل المستفتي، ويجيب المفتي بفتوى، ويعتمدها الباحث، ويُرصد الأداء على بطاقة المهارات، وتُستخرج النتائج من المنصة نفسها.</p>
        </div>
        <div class="card">
          <h2>${UI.esc(I18N.t("login.title"))}</h2>
          <form id="fLogin">
            <label class="f" for="lEmail">${UI.esc(I18N.t("login.email"))}</label>
            <input id="lEmail" type="email" autocomplete="username">
            <label class="f" for="lPass">${UI.esc(I18N.t("login.password"))}</label>
            <input id="lPass" type="password" autocomplete="current-password">
            <div class="btn-row" style="margin-top:1rem">
              <button class="btn" type="submit">${UI.esc(I18N.t("action.login"))}</button>
              <a class="btn ghost" href="#/register">${UI.esc(I18N.t("login.new"))}</a>
            </div>
          </form>
          <div class="divider"></div>
          <p class="small muted">${UI.esc(I18N.t("login.note"))}</p>
          <p class="small"><a href="#/bank">${UI.esc(I18N.t("login.bank"))}</a> · <a href="#" data-act="lang">${UI.esc(I18N.t("lang.switch"))}</a></p>
        </div>
      </div>`,
      mount() {
        document.getElementById("fLogin").addEventListener("submit", async (e) => {
          e.preventDefault();
          try {
            await Store.login(document.getElementById("lEmail").value, document.getElementById("lPass").value);
            go("home"); render();
          } catch (err) { UI.toast(err.message); }
        });
      }
    };
  };

  V.register = function () {
    const open = Store.settings().registration.askersOpen;
    return {
      html: `
      <div class="card">
        <h2>حساب جديد</h2>
        ${open ? "" : `<div class="card tight" style="background:var(--amber-bg);border-color:#f0e0bb">التسجيل العام مغلق حاليًا؛ يُفتح حساب المستفتي بدعوة من إدارة البرنامج.</div>`}
        <form id="fReg">
          <label class="f" for="rRole">نوع الحساب</label>
          <select id="rRole">
            <option value="asker">مستفتٍ (أسأل وأتابع الفتوى)</option>
            <option value="mufti">مفتٍ (يجيب عن الأسئلة) — بدعوة</option>
            <option value="observer">راصد (يرصد الأداء على البطاقة) — بدعوة</option>
          </select>
          <div id="invWrap" hidden>
            <label class="f" for="rInv">رمز الدعوة</label>
            <input id="rInv" type="text" placeholder="INV-XXXXX" style="direction:ltr;text-align:left">
          </div>
          <label class="f" for="rName">الاسم الكامل</label>
          <input id="rName" type="text" autocomplete="name">
          <label class="f" for="rEmail">البريد الإلكتروني</label>
          <input id="rEmail" type="email" autocomplete="email">
          <label class="f" for="rPass">كلمة المرور (٨ أحرف على الأقل)</label>
          <input id="rPass" type="password" autocomplete="new-password">
          <div class="btn-row" style="margin-top:1rem">
            <button class="btn" type="submit">إنشاء الحساب</button>
            <a class="btn ghost" href="#/login">لدي حساب</a>
          </div>
        </form>
      </div>`,
      mount() {
        const role = document.getElementById("rRole");
        const inv = document.getElementById("invWrap");
        role.addEventListener("change", () => { inv.hidden = role.value === "asker"; });
        document.getElementById("fReg").addEventListener("submit", async (e) => {
          e.preventDefault();
          try {
            await Store.register({
              name: document.getElementById("rName").value,
              email: document.getElementById("rEmail").value,
              password: document.getElementById("rPass").value,
              role: role.value,
              inviteCode: document.getElementById("rInv").value
            });
            UI.toast("تم إنشاء الحساب.");
            go("home"); render();
          } catch (err) { UI.toast(err.message); }
        });
      }
    };
  };
})();
