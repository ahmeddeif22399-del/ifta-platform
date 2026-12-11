-- منصة الفتوى الرقمية — جدول المزامنة وسياساته
-- يُلصق كاملًا في Supabase ← SQL Editor ← Run. آمن للتشغيل أكثر من مرة.

create table if not exists records (
  id text primary key,
  kind text not null,                       -- users / questions / fatwas / observations / ...
  data jsonb not null,                      -- الكائن كاملًا
  updated_at timestamptz not null default now()
);

alter table records enable row level security;

-- القراءة: كل مستخدم مسجَّل يقرأ، والتطبيق يخفي ما لا يخص دوره
drop policy if exists r_read on records;
create policy r_read on records for select to authenticated using (true);

-- الإنشاء والتحديث: للمسجَّلين
drop policy if exists r_ins on records;
create policy r_ins on records for insert to authenticated with check (true);

drop policy if exists r_upd on records;
create policy r_upd on records for update to authenticated using (true) with check (true);

-- فهرس للمزامنة التزايدية
create index if not exists records_upd on records (updated_at desc);
create index if not exists records_kind on records (kind);

-- ملاحظة: التسجيل العام للمستفتين مفتوح، وحسابات المفتين والراصدين تُنشأ من لوحة الإدارة.
-- لتعطيل تأكيد البريد عند التسجيل (اختياري، يوفّر خطوة): Authentication ← Providers ← Email
--   وأغلق Confirm email. لكنه يقلّل التحقق من صحة البريد، فاتركه مفتوحًا إن أردت.
