-- ════════════════════════════════════════════════════════════════════
-- منصة الفتوى الرقمية — تحصين النسخة ٢ (بوابة الجلسات)
-- يُلصق كاملًا في Supabase ← SQL Editor ← Run. آمن للتشغيل أكثر من مرة.
-- بعد تشغيله: لا أحد يقرأ أو يكتب أي بيانات بدون تسجيل دخول حقيقي.
-- ════════════════════════════════════════════════════════════════════

-- ١) الحسابات (مكانها الجديد، بمعزل عن جدول البيانات) ────────────────
create table if not exists app_users (
  id         text primary key,
  email      text unique not null,
  name       text not null,
  role       text not null check (role in ('admin','mufti','observer','asker')),
  active     boolean not null default true,
  salt       text not null,
  pass       text not null,
  code       text,
  created_at timestamptz not null default now()
);

-- ٢) الجلسات (رمز عشوائي لكل دخول، ينتهي بعد ٣٠ يومًا) ───────────────
create table if not exists sessions (
  token      text primary key,
  user_id    text not null references app_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- ٣) نقل الحسابات القديمة من records إلى app_users (بنفس كلمة المرور) ──
insert into app_users (id, email, name, role, active, salt, pass, code, created_at)
select r.data->>'id',
       lower(trim(r.data->>'email')),
       coalesce(r.data->>'name',''),
       case when r.data->>'role' in ('admin','mufti','observer','asker') then r.data->>'role' else 'asker' end,
       coalesce((r.data->>'active')::boolean, true),
       r.data->>'salt',
       r.data->>'pass',
       r.data->>'code',
       coalesce(nullif(r.data->>'createdAt','')::timestamptz, now())
from records r
where r.kind = 'users'
  and r.data ? 'pass' and r.data ? 'salt'
  and not (r.data ? '__deleted')
  and coalesce(r.data->>'email','') <> ''
on conflict (id) do nothing;

-- ٤) إزالة كلمة المرور والملح من صفوف المستخدمين في جدول البيانات ──────
update records
set data = data - 'salt' - 'pass'
where kind = 'users' and (data ? 'salt' or data ? 'pass');

-- ٥) قفل الجدول: لا صلاحيات لأي دور، ولا سياسة واحدة ──────────────────
alter table records enable row level security;
revoke all on table records from anon, authenticated;
revoke all on table app_users from anon, authenticated;
revoke all on table sessions from anon, authenticated;
alter table app_users enable row level security;
alter table sessions  enable row level security;

drop policy if exists r_read on records;
drop policy if exists r_ins  on records;
drop policy if exists r_upd  on records;
drop policy if exists r_del  on records;

-- ٦) دوال مساعدة (تعمل بصلاحية المالك، فلا تحتاج صلاحيات للزائر) ──────
create or replace function app_token() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-session', '')
$$;

create or replace function app_me_row() returns app_users
language sql stable security definer set search_path = public as $$
  select u.* from sessions s
  join app_users u on u.id = s.user_id
  where s.token = app_token() and s.expires_at > now() and u.active
  limit 1
$$;

create or replace function app_uid() returns text
language sql stable security definer set search_path = public as $$
  select id from app_me_row()
$$;

create or replace function app_role() returns text
language sql stable security definer set search_path = public as $$
  select role from app_me_row()
$$;

create or replace function app_hash(p_salt text, p_password text) returns text
language sql immutable as $$
  select 's256$' || encode(sha256(convert_to(p_salt || '::' || p_password, 'UTF8')), 'hex')
$$;

create or replace function app_new_token() returns text
language sql volatile as $$
  select encode(sha256(convert_to(gen_random_uuid()::text || clock_timestamp()::text || random()::text, 'UTF8')), 'hex')
$$;

create or replace function app_new_id() returns text
language sql volatile as $$
  select gen_random_uuid()::text
$$;

-- ٧) هل توجد حسابات؟ (تحدد هل تظهر صفحة التهيئة) ──────────────────────
create or replace function app_has_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_users)
$$;

-- ٨) إنشاء الجلسة وإرجاع الرمز ────────────────────────────────────────
create or replace function app_start_session(p_user app_users) returns json
language plpgsql security definer set search_path = public as $$
declare tok text;
begin
  tok := app_new_token();
  insert into sessions(token, user_id, expires_at) values (tok, p_user.id, now() + interval '30 days');
  delete from sessions where expires_at < now();
  return json_build_object(
    'token', tok,
    'user', json_build_object('id', p_user.id, 'name', p_user.name, 'email', p_user.email,
                              'role', p_user.role, 'code', p_user.code, 'active', p_user.active)
  );
end $$;

-- ٩) الدخول ───────────────────────────────────────────────────────────
create or replace function app_login(p_email text, p_password text) returns json
language plpgsql security definer set search_path = public as $$
declare u app_users;
begin
  select * into u from app_users where email = lower(trim(coalesce(p_email,''))) limit 1;
  if u.id is null then raise exception 'لا يوجد حساب بهذا البريد.' using errcode = '28000'; end if;
  if not u.active then raise exception 'هذا الحساب موقوف. تواصل مع الإدارة.' using errcode = '28000'; end if;
  if app_hash(u.salt, coalesce(p_password,'')) <> u.pass then
    raise exception 'كلمة المرور غير صحيحة.' using errcode = '28000';
  end if;
  return app_start_session(u);
end $$;

-- ١٠) التسجيل (المستفتي بنفسه؛ المفتي والراصد بدعوة؛ أول حساب مدير) ────
create or replace function app_register(p_name text, p_email text, p_password text,
                                        p_role text default 'asker', p_invite text default null)
returns json language plpgsql security definer set search_path = public as $$
declare u app_users; salt text; inv record; n_askers int; role_ text; email_ text;
begin
  role_ := coalesce(nullif(p_role,''), 'asker');
  if role_ not in ('admin','mufti','observer','asker') then raise exception 'دور غير معروف.'; end if;
  email_ := lower(trim(coalesce(p_email,'')));
  if length(trim(coalesce(p_name,''))) < 3 then raise exception 'اكتب الاسم الكامل (٣ أحرف على الأقل).'; end if;
  if email_ !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'البريد الإلكتروني غير صحيح.'; end if;
  if length(coalesce(p_password,'')) < 8 then raise exception 'كلمة المرور ٨ أحرف على الأقل.'; end if;
  if exists (select 1 from app_users where email = email_) then raise exception 'هذا البريد مسجَّل بالفعل.'; end if;

  if role_ = 'asker' then
    -- التسجيل العام مفتوح للمستفتين
    null;
  elsif role_ = 'admin' then
    if exists (select 1 from app_users) then
      raise exception 'المدير يُنشأ مرة واحدة عند التهيئة.';
    end if;
  else
    select * into inv from records r
      where r.kind = 'invites' and r.data->>'code' = trim(coalesce(p_invite,''))
        and coalesce(r.data->>'usedBy','') = ''
      limit 1;
    if inv.id is null then raise exception 'حساب المفتي أو الراصد يُفتح بدعوة من إدارة البرنامج.'; end if;
    if inv.data->>'role' <> role_ then raise exception 'رمز الدعوة لا يخص هذا الدور.'; end if;
  end if;

  salt := app_new_id();
  select count(*) into n_askers from app_users where role = 'asker';
  insert into app_users(id, email, name, role, active, salt, pass, code)
  values (app_new_id(), email_, trim(p_name), role_, true, salt, app_hash(salt, p_password),
          case when role_ = 'asker' then 'م-' || lpad((n_askers + 1)::text, 3, '0') else null end)
  returning * into u;

  if role_ in ('mufti','observer') then
    update records set data = data || jsonb_build_object('usedBy', email_, 'usedAt', now())
      where id = inv.id;
  end if;

  insert into records(id, kind, data, updated_at)
  values (u.id, 'users', jsonb_build_object('id', u.id, 'name', u.name, 'role', u.role, 'email', u.email,
                                            'code', u.code, 'active', true, 'createdAt', u.created_at), now())
  on conflict (id) do update set data = excluded.data, updated_at = now();

  return app_start_session(u);
end $$;

-- ١١) إنشاء حساب من لوحة الإدارة (مدير فقط) ──────────────────────────
create or replace function app_create_user(p_name text, p_email text, p_password text, p_role text)
returns json language plpgsql security definer set search_path = public as $$
declare u app_users; salt text; email_ text; n_askers int;
begin
  if app_role() is distinct from 'admin' then raise exception 'هذه العملية من صلاحية المدرب/الباحث.' using errcode = '28000'; end if;
  if coalesce(p_role,'') not in ('mufti','observer','asker','admin') then raise exception 'دور غير معروف.'; end if;
  email_ := lower(trim(coalesce(p_email,'')));
  if email_ !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'البريد الإلكتروني غير صحيح.'; end if;
  if exists (select 1 from app_users where email = email_) then raise exception 'هذا البريد مسجَّل بالفعل.'; end if;
  if length(coalesce(p_password,'')) < 8 then raise exception 'كلمة المرور ٨ أحرف على الأقل.'; end if;
  salt := app_new_id();
  select count(*) into n_askers from app_users where role = 'asker';
  insert into app_users(id, email, name, role, active, salt, pass, code)
  values (app_new_id(), email_, trim(coalesce(p_name,'')), p_role, true, salt, app_hash(salt, p_password),
          case when p_role = 'asker' then 'م-' || lpad((n_askers + 1)::text, 3, '0') else null end)
  returning * into u;
  insert into records(id, kind, data, updated_at)
  values (u.id, 'users', jsonb_build_object('id', u.id, 'name', u.name, 'role', u.role, 'email', u.email,
                                            'code', u.code, 'active', true, 'createdAt', u.created_at), now())
  on conflict (id) do update set data = excluded.data, updated_at = now();
  return json_build_object('id', u.id, 'name', u.name, 'email', u.email, 'role', u.role, 'code', u.code, 'active', u.active);
end $$;

-- ١٢) إيقاف/تشغيل حساب (مدير فقط) ────────────────────────────────────
create or replace function app_set_active(p_id text, p_active boolean) returns json
language plpgsql security definer set search_path = public as $$
begin
  if app_role() is distinct from 'admin' then raise exception 'هذه العملية من صلاحية المدرب/الباحث.' using errcode='28000'; end if;
  update app_users set active = p_active where id = p_id;
  update records set data = data || jsonb_build_object('active', p_active), updated_at = now()
    where kind = 'users' and id = p_id;
  if p_active is false then delete from sessions where user_id = p_id; end if;
  return json_build_object('ok', true);
end $$;

-- ١٣) تغيير كلمة المرور ──────────────────────────────────────────────
create or replace function app_change_password(p_old text, p_new text) returns json
language plpgsql security definer set search_path = public as $$
declare u app_users; salt text;
begin
  select * into u from app_me_row();
  if u.id is null then raise exception 'لا جلسة.' using errcode='28000'; end if;
  if app_hash(u.salt, coalesce(p_old,'')) <> u.pass then raise exception 'كلمة المرور الحالية غير صحيحة.'; end if;
  if length(coalesce(p_new,'')) < 8 then raise exception 'كلمة المرور الجديدة ٨ أحرف على الأقل.'; end if;
  salt := app_new_id();
  update app_users set salt = salt, pass = app_hash(salt, p_new) where id = u.id;
  return json_build_object('ok', true);
end $$;

-- ١٤) من أنا / خروج ──────────────────────────────────────────────────
create or replace function app_me() returns json
language sql stable security definer set search_path = public as $$
  select case when app_uid() is null then null else
    (select json_build_object('id', u.id, 'name', u.name, 'email', u.email, 'role', u.role,
                              'code', u.code, 'active', u.active)
     from app_me_row() u)
  end
$$;

create or replace function app_logout() returns json
language plpgsql security definer set search_path = public as $$
begin
  delete from sessions where token = app_token();
  return json_build_object('ok', true);
end $$;

-- ١٥) القراءة: يرجّع فقط ما يحق للداخل رؤيته ──────────────────────────
drop function if exists app_pull();
create or replace function app_pull() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid text; rl text; out jsonb;
begin
  uid := app_uid(); rl := app_role();
  if uid is null then raise exception 'يلزم تسجيل الدخول.' using errcode='28000'; end if;

  if rl = 'admin' then
    select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'data', r.data, 'updated_at', r.updated_at)
                             order by r.updated_at), '[]'::jsonb) into out
      from records r where not (r.data ? '__deleted');
  elsif rl = 'mufti' then
    select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'data', r.data, 'updated_at', r.updated_at)
                             order by r.updated_at), '[]'::jsonb) into out
      from records r
      where not (r.data ? '__deleted')
        and r.kind in ('users','questions','messages','fatwas');
  elsif rl = 'observer' then
    select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'data', r.data, 'updated_at', r.updated_at)
                             order by r.updated_at), '[]'::jsonb) into out
      from records r
      where not (r.data ? '__deleted')
        and (r.kind in ('users','questions','messages')
             or (r.kind = 'fatwas' and r.data->>'status' = 'sent')
             or (r.kind = 'observations' and r.data->>'raterId' = uid));
  else  -- asker
    select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'data', r.data, 'updated_at', r.updated_at)
                             order by r.updated_at), '[]'::jsonb) into out
      from records r
      where not (r.data ? '__deleted')
        and (
          (r.kind = 'users'  and r.data->>'id' = uid)
          or (r.kind = 'questions' and r.data->>'askerId' = uid)
          or (r.kind = 'messages'  and (r.data->>'fromId' = uid or exists (
                select 1 from records q where q.kind = 'questions' and q.id = r.data->>'questionId'
                  and q.data->>'askerId' = uid)))
          or (r.kind = 'fatwas' and r.data->>'status' = 'sent' and exists (
                select 1 from records q where q.kind = 'questions' and q.id = r.data->>'questionId'
                  and q.data->>'askerId' = uid))
          or (r.kind in ('tests','submissions','selfchecks') and r.data->>'userId' = uid)
        );
  end if;
  -- إخفاء بريد غير المدير (خصوصية)
  if rl <> 'admin' then
    out := (select coalesce(jsonb_agg(
              case when x->>'kind' = 'users' then
                     jsonb_build_object('id', x->>'id', 'kind', x->>'kind', 'updated_at', x->>'updated_at',
                                        'data', (x->'data') - 'email')
                   else x end), '[]'::jsonb)
            from jsonb_array_elements(out) x);
  end if;
  return out;
end $$;

-- ١٦) الكتابة: كل صف يُفحص على حدة؛ المرفوض يُرجَع ولا يُحفظ ─────────────
create or replace function app_push(p_rows jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare
  uid text; rl text; row_ jsonb; kind_ text; id_ text; data_ jsonb;
  ok_ int := 0; rej jsonb := '[]'::jsonb; allowed boolean; cur record;
begin
  uid := app_uid(); rl := app_role();
  if uid is null then raise exception 'يلزم تسجيل الدخول.' using errcode='28000'; end if;

  for row_ in select * from jsonb_array_elements(coalesce(p_rows,'[]'::jsonb)) loop
    id_   := row_->>'id';
    kind_ := row_->>'kind';
    data_ := coalesce(row_->'data', '{}'::jsonb) - 'salt' - 'pass';   -- لا أسرار في جدول البيانات
    allowed := false;

    if id_ is null or kind_ is null then
      allowed := false;
    elsif kind_ in ('users','invites') then
      allowed := false;        -- الحسابات والدعوات تُدار بالدوال فقط
    elsif rl = 'admin' then
      allowed := true;
    elsif kind_ = 'questions' then
      if rl = 'asker' then
        allowed := (data_->>'askerId' = uid);
      elsif rl = 'mufti' then
        select * into cur from records where records.id = id_ and records.kind = 'questions';
        allowed := (cur.id is null)
                   or coalesce(cur.data->>'assignedTo','') = ''
                   or cur.data->>'assignedTo' = uid;
        if allowed and cur.id is not null then
          -- المفتي يعدّل حالة السؤال وإسناده فقط، لا نص السؤال ولا اعتماد الإجابة
          data_ := cur.data || jsonb_build_object(
            'status',     case when coalesce(data_->>'status', cur.data->>'status') in ('new','assigned','writing','pending_approval')
                               then coalesce(data_->>'status', cur.data->>'status')
                               else cur.data->>'status' end,
            'assignedTo', coalesce(data_->>'assignedTo', cur.data->>'assignedTo'),
            'assignedAt', coalesce(data_->>'assignedAt', cur.data->>'assignedAt'),
            'writingAt',  coalesce(data_->>'writingAt', cur.data->>'writingAt'));
        end if;
      end if;
    elsif kind_ = 'messages' then
      allowed := (data_->>'fromId' = uid) or (rl = 'mufti');
    elsif kind_ = 'fatwas' then
      if rl = 'mufti' then
        select * into cur from records where records.id = id_ and records.kind = 'fatwas';
        if cur.id is null then
          allowed := (data_->>'muftiId' = uid);
        else
          allowed := (cur.data->>'muftiId' = uid);
          if allowed then
            data_ := cur.data || (data_ - 'status' - 'approvedBy' - 'sentAt' - 'muftiId' - 'questionId' - 'createdAt');
          end if;
        end if;
        if allowed then
          data_ := data_ - 'approvedBy' - 'sentAt';
          if data_->>'status' = 'sent' then
            data_ := jsonb_set(data_, '{status}', to_jsonb('pending_approval'::text));
          end if;
        end if;
      end if;
    elsif kind_ = 'observations' then
      allowed := (rl = 'observer' and data_->>'raterId' = uid);
    elsif kind_ in ('tests','submissions','selfchecks') then
      allowed := (data_->>'userId' = uid);
    end if;

    if allowed then
      insert into records(id, kind, data, updated_at)
      values (id_, kind_, data_, now())
      on conflict (id) do update set kind = excluded.kind, data = excluded.data, updated_at = now();
      ok_ := ok_ + 1;
    else
      rej := rej || to_jsonb(id_);
    end if;
  end loop;

  return json_build_object('ok', ok_, 'rejected', rej);
end $$;

-- ١٧) دعوات المفتين والراصدين (مدير فقط) ─────────────────────────────
create or replace function app_create_invite(p_role text) returns json
language plpgsql security definer set search_path = public as $$
declare code_ text; id_ text;
begin
  if app_role() is distinct from 'admin' then raise exception 'هذه العملية من صلاحية المدرب/الباحث.' using errcode='28000'; end if;
  if p_role not in ('mufti','observer') then raise exception 'الدعوة للمفتي أو الراصد فقط.'; end if;
  code_ := 'INV-' || upper(substr(encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'), 1, 5));
  id_ := app_new_id();
  insert into records(id, kind, data, updated_at)
  values (id_, 'invites', jsonb_build_object('id', id_, 'code', code_, 'role', p_role,
                                             'createdAt', now(), 'usedBy', null, 'usedAt', null), now());
  return json_build_object('id', id_, 'code', code_, 'role', p_role);
end $$;

-- ١٨) الصلاحيات: الزائر ينادي الدوال فقط، ولا يلمس أي جدول ─────────────
revoke all on function app_has_admin() from public;
revoke all on function app_login(text,text) from public;
revoke all on function app_register(text,text,text,text,text) from public;
revoke all on function app_create_user(text,text,text,text) from public;
revoke all on function app_set_active(text,boolean) from public;
revoke all on function app_change_password(text,text) from public;
revoke all on function app_me() from public;
revoke all on function app_logout() from public;
revoke all on function app_pull() from public;
revoke all on function app_push(jsonb) from public;
revoke all on function app_create_invite(text) from public;
revoke all on function app_token() from public;
revoke all on function app_me_row() from public;
revoke all on function app_uid() from public;
revoke all on function app_role() from public;

grant execute on function app_has_admin() to anon, authenticated;
grant execute on function app_login(text,text) to anon, authenticated;
grant execute on function app_register(text,text,text,text,text) to anon, authenticated;
grant execute on function app_create_user(text,text,text,text) to anon, authenticated;
grant execute on function app_set_active(text,boolean) to anon, authenticated;
grant execute on function app_change_password(text,text) to anon, authenticated;
grant execute on function app_me() to anon, authenticated;
grant execute on function app_logout() to anon, authenticated;
grant execute on function app_pull() to anon, authenticated;
grant execute on function app_push(jsonb) to anon, authenticated;
grant execute on function app_create_invite(text) to anon, authenticated;

-- ملاحظة: لا يوجد أي grant على جدولي records و app_users و sessions لأي دور عام.
-- كل قراءة وكتابة تمرّ عبر الدوال أعلاه بعد التحقق من رمز الجلسة والدور.
