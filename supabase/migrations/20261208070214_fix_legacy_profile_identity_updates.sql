-- Keep legacy incomplete profiles editable for unrelated fields while preventing
-- partial identity edits. Complete profiles cannot have required identity fields cleared.
create or replace function private.validate_profile_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_has_any_name boolean;
  v_has_all_names boolean;
  v_identity_changed boolean;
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

  if tg_op = 'INSERT' then
    v_identity_changed := true;
  else
    v_identity_changed :=
      new.first_name is distinct from old.first_name
      or new.father_name is distinct from old.father_name
      or new.last_name is distinct from old.last_name
      or new.phone is distinct from old.phone;
  end if;

  if v_identity_changed and (not v_has_all_names or new.phone is null) then
    raise exception using errcode = '22023',
      message = 'رقم الهاتف والاسم الثلاثي مطلوبة معًا.';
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
