-- Yashffin account identity requirements
-- Applied to Supabase project julxmwfgzztodrjbcmor as migration 20261208070024.

create or replace function private.normalize_libyan_phone(p_phone text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text;
begin
  v := translate(
    regexp_replace(coalesce(p_phone, ''), '[[:space:]()-]', '', 'g'),
    '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹',
    '01234567890123456789'
  );

  if v ~ '^09[1-5][0-9]{7}$' then
    v := '+218' || substr(v, 2);
  elsif v !~ '^\+2189[1-5][0-9]{7}$' then
    raise exception using errcode = '22023',
      message = 'رقم الهاتف غير صالح. استخدم 091–095 متبوعة بسبعة أرقام أو الصيغة الدولية +218.';
  end if;

  if substr(v, 7) = repeat(substr(v, 7, 1), 7) then
    raise exception using errcode = '22023',
      message = 'رقم الهاتف يبدو رقمًا وهميًا أو متكررًا.';
  end if;

  return v;
end;
$$;

update public.profiles
set phone = private.normalize_libyan_phone(phone)
where phone is not null;

update auth.users u
set phone = p.phone
from public.profiles p
where p.id = u.id
  and p.phone is not null
  and u.phone is distinct from p.phone;

alter table public.profiles
  add column if not exists first_name text,
  add column if not exists father_name text,
  add column if not exists last_name text;

update public.profiles
set first_name = split_part(btrim(full_name), ' ', 1),
    father_name = split_part(btrim(full_name), ' ', 2),
    last_name = split_part(btrim(full_name), ' ', 3)
where first_name is null
  and father_name is null
  and last_name is null
  and phone is not null
  and btrim(full_name) ~ '^[^[:space:]]+[[:space:]]+[^[:space:]]+[[:space:]]+[^[:space:]]+$';

alter table public.profiles
  add constraint profiles_phone_format_check
  check (
    phone is null or (
      phone ~ '^\+2189[1-5][0-9]{7}$'
      and substr(phone, 7) <> repeat(substr(phone, 7, 1), 7)
    )
  ),
  add constraint profiles_name_parts_check
  check (
    (first_name is null and father_name is null and last_name is null)
    or (
      first_name is not null and btrim(first_name) <> ''
      and father_name is not null and btrim(father_name) <> ''
      and last_name is not null and btrim(last_name) <> ''
    )
  );

create unique index if not exists profiles_phone_unique_idx
  on public.profiles (phone)
  where phone is not null;

create unique index if not exists profiles_full_name_unique_idx
  on public.profiles (
    lower(regexp_replace(btrim(first_name), '[[:space:]]+', ' ', 'g')),
    lower(regexp_replace(btrim(father_name), '[[:space:]]+', ' ', 'g')),
    lower(regexp_replace(btrim(last_name), '[[:space:]]+', ' ', 'g'))
  )
  where first_name is not null and father_name is not null and last_name is not null;

create or replace function private.validate_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_first text;
  v_father text;
  v_last text;
  v_phone text;
begin
  if new.email is null or btrim(new.email) = '' then
    raise exception using errcode = '22023', message = 'البريد الإلكتروني إلزامي.';
  end if;
  new.email := lower(btrim(new.email));

  v_first := regexp_replace(btrim(coalesce(new.raw_user_meta_data->>'first_name', '')), '[[:space:]]+', ' ', 'g');
  v_father := regexp_replace(btrim(coalesce(new.raw_user_meta_data->>'father_name', '')), '[[:space:]]+', ' ', 'g');
  v_last := regexp_replace(btrim(coalesce(new.raw_user_meta_data->>'last_name', '')), '[[:space:]]+', ' ', 'g');

  if v_first = '' or v_father = '' or v_last = '' then
    raise exception using errcode = '22023',
      message = 'الاسم الثلاثي إلزامي: الاسم الأول واسم الأب واللقب.';
  end if;

  v_phone := private.normalize_libyan_phone(
    coalesce(nullif(new.phone, ''), new.raw_user_meta_data->>'phone')
  );

  if new.phone is not null
     and nullif(new.raw_user_meta_data->>'phone', '') is not null
     and private.normalize_libyan_phone(new.raw_user_meta_data->>'phone') <> v_phone then
    raise exception using errcode = '22023',
      message = 'رقم الهاتف في بيانات الحساب غير متطابق.';
  end if;

  new.phone := v_phone;
  new.raw_user_meta_data := coalesce(new.raw_user_meta_data, '{}'::jsonb)
    || jsonb_build_object(
      'first_name', v_first,
      'father_name', v_father,
      'last_name', v_last,
      'full_name', v_first || ' ' || v_father || ' ' || v_last,
      'phone', v_phone
    );

  return new;
end;
$$;

drop trigger if exists validate_new_auth_user_before_insert on auth.users;
create trigger validate_new_auth_user_before_insert
before insert on auth.users
for each row execute function private.validate_new_auth_user();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_city smallint;
  v_first text;
  v_father text;
  v_last text;
begin
  if (new.raw_user_meta_data->>'city_id') ~ '^[0-9]{1,3}$' then
    select id into v_city
    from public.cities
    where id = (new.raw_user_meta_data->>'city_id')::smallint;
  end if;

  v_first := new.raw_user_meta_data->>'first_name';
  v_father := new.raw_user_meta_data->>'father_name';
  v_last := new.raw_user_meta_data->>'last_name';

  insert into public.profiles (
    id, full_name, first_name, father_name, last_name, phone, city_id
  )
  values (
    new.id,
    v_first || ' ' || v_father || ' ' || v_last,
    v_first,
    v_father,
    v_last,
    new.phone,
    v_city
  );

  insert into public.patients (user_id) values (new.id);
  insert into public.user_roles (user_id, role) values (new.id, 'patient');

  return new;
end;
$$;

create or replace function private.validate_profile_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_has_any_name boolean;
  v_has_all_names boolean;
begin
  v_has_any_name := new.first_name is not null
    or new.father_name is not null
    or new.last_name is not null;
  v_has_all_names := new.first_name is not null
    and btrim(new.first_name) <> ''
    and new.father_name is not null
    and btrim(new.father_name) <> ''
    and new.last_name is not null
    and btrim(new.last_name) <> '';

  if v_has_any_name and not v_has_all_names then
    raise exception using errcode = '22023',
      message = 'يجب إدخال الاسم الأول واسم الأب واللقب معًا.';
  end if;

  if tg_op = 'UPDATE'
     and (old.first_name is not null or old.father_name is not null
          or old.last_name is not null or old.phone is not null)
     and (not v_has_all_names or new.phone is null) then
    raise exception using errcode = '22023',
      message = 'لا يمكن حذف بيانات الهوية الإلزامية من الحساب.';
  end if;

  if v_has_all_names then
    if new.phone is null then
      raise exception using errcode = '22023', message = 'رقم الهاتف إلزامي.';
    end if;
    if private.normalize_libyan_phone(new.phone) <> new.phone then
      raise exception using errcode = '22023',
        message = 'يجب تخزين رقم الهاتف بالصيغة الدولية الموحدة +218.';
    end if;

    new.first_name := regexp_replace(btrim(new.first_name), '[[:space:]]+', ' ', 'g');
    new.father_name := regexp_replace(btrim(new.father_name), '[[:space:]]+', ' ', 'g');
    new.last_name := regexp_replace(btrim(new.last_name), '[[:space:]]+', ' ', 'g');
    new.full_name := new.first_name || ' ' || new.father_name || ' ' || new.last_name;
  end if;

  return new;
end;
$$;

drop trigger if exists validate_profile_identity on public.profiles;
create trigger validate_profile_identity
before insert or update on public.profiles
for each row execute function private.validate_profile_identity();
