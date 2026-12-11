-- منصة الفتوى الرقمية — جدول المزامنة وسياساته
-- يُلصق كاملًا في Supabase ← SQL Editor ← Run. آمن للتشغيل أكثر من مرة.

create table if not exists records (
  id text primary key,
  kind text not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table records enable row level security;

drop policy if exists r_read on records;
drop policy if exists r_ins on records;
drop policy if exists r_upd on records;

create policy r_read on records for select to public using (true);
create policy r_ins on records for insert to public with check (true);
create policy r_upd on records for update to public using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.records to anon, authenticated;

create index if not exists records_upd on records (updated_at desc);
create index if not exists records_kind on records (kind);

-- ملاحظة أمنية: السياسات أعلاه تسمح لمن يملك المفتاح العام (anon) بالقراءة والكتابة،
-- لأن المنصة تسجّل حساباتها محليًّا وتزامن البيانات بالمفتاح العام.
-- النسخة المشدَّدة: تفعيل Supabase Auth وتسجيل كل مستخدم فيه، ثم تغيير السياسات إلى:
--   to authenticated ... using (auth.uid() is not null)
-- وهذا هو التحصين التالي قبل التطبيق الميداني الفعلي.
