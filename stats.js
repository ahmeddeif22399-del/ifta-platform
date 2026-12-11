// stats.js — معاملات إحصائية تُحسب في المتصفح (بلا مكتبات خارجية)
(function (global) {
  "use strict";

  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const mean = (a) => (a.length ? sum(a) / a.length : 0);
  function sd(a) {
    if (a.length < 2) return 0;
    const m = mean(a);
    return Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1));
  }
  function median(a) {
    if (!a.length) return 0;
    const s = [...a].sort((x, y) => x - y);
    const i = Math.floor(s.length / 2);
    return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
  }
  const round = (x, d = 2) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);

  // التوزيع الطبيعي المعياري: دالة التوزيع التراكمي
  function normCdf(z) {
    // تقريب Abramowitz–Stegun
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989422804014327 * Math.exp(-z * z / 2);
    const p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return z >= 0 ? 1 - p : p;
  }
  const pTwoSided = (z) => 2 * (1 - normCdf(Math.abs(z)));

  // رتب مع معالجة القيم المتساوية (متوسط الرتب)
  function ranks(a) {
    const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]);
    const r = new Array(a.length).fill(0);
    let i = 0;
    while (i < idx.length) {
      let j = i;
      while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      const avg = (i + j + 2) / 2; // رتبة من 1
      for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
      i = j + 1;
    }
    return r;
  }

  // اختبار ويلكوكسون للرتب الموقعة (عينة مرتبطة: قبلي/بعدي)
  function wilcoxon(pre, post) {
    const diffs = [];
    for (let i = 0; i < pre.length; i++) {
      const d = post[i] - pre[i];
      if (d !== 0) diffs.push(d);
    }
    const n = diffs.length;
    if (!n) return { n: 0, W: 0, z: 0, p: 1, note: "لا فروق غير صفرية" };
    const abs = diffs.map(Math.abs);
    const r = ranks(abs);
    let wPlus = 0, wMinus = 0;
    diffs.forEach((d, i) => (d > 0 ? (wPlus += r[i]) : (wMinus += r[i])));
    const W = Math.min(wPlus, wMinus);
    const mu = (n * (n + 1)) / 4;
    // تصحيح القيم المتساوية في التباين
    const groups = {};
    abs.forEach((v) => (groups[v] = (groups[v] || 0) + 1));
    let tieSum = 0;
    Object.values(groups).forEach((c) => { if (c > 1) tieSum += c ** 3 - c; });
    const sigma = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24 - tieSum / 48);
    const z = sigma ? (W - mu) / sigma : 0;
    return { n, W: round(W), z: round(z, 3), p: round(pTwoSided(z), 4), wPlus: round(wPlus), wMinus: round(wMinus) };
  }

  // حجم الأثر من اختبار ويلكوكسون: r = |z| / √n
  function effectSizeR(z, n) { return n ? round(Math.abs(z) / Math.sqrt(n), 3) : null; }

  // كابا كوهين الموزون خطيًّا (تقدير منفصل رتبي: 0..3)
  function kappaWeighted(a, b, levels) {
    const k = levels || 4;
    const n = a.length;
    if (!n) return { kappa: null, po: null, n: 0 };
    const obs = Array.from({ length: k }, () => new Array(k).fill(0));
    for (let i = 0; i < n; i++) obs[a[i]][b[i]]++;
    const rowSum = obs.map((r) => sum(r));
    const colSum = Array.from({ length: k }, (_, j) => sum(obs.map((r) => r[j])));
    let po = 0, pe = 0;
    for (let i = 0; i < k; i++)
      for (let j = 0; j < k; j++) {
        const w = 1 - Math.abs(i - j) / (k - 1); // وزن خطي
        po += w * (obs[i][j] / n);
        pe += w * ((rowSum[i] * colSum[j]) / (n * n));
      }
    const kappa = pe === 1 ? 1 : (po - pe) / (1 - pe);
    // نسبة الاتفاق الخام (تطابق تام)
    let exact = 0;
    for (let i = 0; i < k; i++) exact += obs[i][i];
    return { kappa: round(kappa, 3), po: round(po, 3), exact: round(exact / n, 3), n };
  }

  // معامل الارتباط الداخلي ICC(2,1): تصميم ثنائي الاتجاه، اتفاق مطلق
  function icc21(m) {
    const n = m.length; // عدد المفحوصين
    if (n < 2) return { icc: null, n };
    const k = m[0].length; // عدد الراصدين
    if (k < 2) return { icc: null, n };
    const grand = mean(m.flat());
    const rowMeans = m.map((r) => mean(r));
    const colMeans = Array.from({ length: k }, (_, j) => mean(m.map((r) => r[j])));
    let ssRows = 0, ssCols = 0, ssTot = 0;
    m.forEach((r, i) => r.forEach((v, j) => {
      ssTot += (v - grand) ** 2;
      ssRows += 0; ssCols += 0;
    }));
    rowMeans.forEach((rm) => (ssRows += k * (rm - grand) ** 2));
    colMeans.forEach((cm) => (ssCols += n * (cm - grand) ** 2));
    const ssErr = ssTot - ssRows - ssCols;
    const msRows = ssRows / (n - 1);
    const msCols = ssCols / (k - 1);
    const msErr = ssErr / ((n - 1) * (k - 1));
    const denom = msRows + (k - 1) * msErr + (k * (msCols - msErr)) / n;
    const icc = denom ? (msRows - msErr) / denom : null;
    return { icc: round(icc, 3), n, k };
  }

  // ألفا كرونباخ لمصفوفة (أفراد × مفردات)
  function cronbachAlpha(m) {
    const n = m.length;
    if (n < 2) return null;
    const k = m[0].length;
    const itemVar = Array.from({ length: k }, (_, j) => sd(m.map((r) => r[j])) ** 2);
    const totalVar = sd(m.map((r) => sum(r))) ** 2;
    if (!totalVar) return null;
    return round((k / (k - 1)) * (1 - sum(itemVar) / totalVar), 3);
  }

  // كودر–ريتشاردسون 21
  function kr21(scores, k) {
    const n = scores.length;
    if (n < 2 || !k) return null;
    const m = mean(scores);
    const v = sd(scores) ** 2;
    if (!v) return null;
    return round((k / (k - 1)) * (1 - (m * (k - m)) / (k * v)), 3);
  }

  function describe(a) {
    if (!a.length) return { n: 0 };
    return { n: a.length, mean: round(mean(a)), sd: round(sd(a)), median: round(median(a)), min: round(Math.min(...a)), max: round(Math.max(...a)) };
  }

  global.Stats = {
    sum, mean, sd, median, round, ranks, normCdf, pTwoSided,
    wilcoxon, effectSizeR, kappaWeighted, icc21, cronbachAlpha, kr21, describe
  };
})(typeof window !== "undefined" ? window : globalThis);
