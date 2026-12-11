// config.js — إعدادات المنصة (تُعدّل من هنا أو من لوحة الإدارة)
window.APP_CONFIG = {
  orgName: "منصة الفتوى الرقمية",
  orgSub: "برنامج تدريبي قائم على تطبيقات الذكاء الاصطناعي في تنمية مهارات الفتوى الرقمية",
  researcher: "أحمد ضيف السيد ضيف",
  // التسجيل: المستفتون يسجّلون بأنفسهم؛ المفتون والراصدون تُنشأ حساباتهم من لوحة الإدارة فقط
  registration: { askersOpen: true, othersByAdmin: true },
  // إرسال الفتوى: "moderate" = تمرّ على اعتماد المدرب/الباحث قبل وصولها للمستفتي، "direct" = تُرسل فورًا
  fatwaApproval: "moderate",
  // زمن الاختبار بالدقائق (يُعلن بعد التجريب الاستطلاعي؛ هذه قيمة تشغيلية قابلة للتعديل)
  testMinutes: 90,
  // الوضع السحابي (Supabase) — يُملأ عند ربط قاعدة البيانات. تركه فارغًا يعني وضعًا محليًا على الجهاز
  supabase: { url: "https://bnsavlbmimkztwiqnxaa.supabase.co", anonKey: "sb_publishable_PYr5Ffq7cLAJH2aJaQU3sA_rmQgL32d" },
  storageKey: "ifta_platform_v1"
};
