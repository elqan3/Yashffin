-- Remove Libyan phone-format restrictions while keeping phone required and unique.
-- Existing auth/profile triggers still call this helper, so make it a trim-only normalizer.
create or replace function private.normalize_libyan_phone(p_phone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(coalesce(p_phone, '')), '');
$$;

alter table public.profiles
  drop constraint if exists profiles_phone_format_check;

-- Keep profiles_phone_unique_idx: phone numbers must remain unique.
-- The auth trigger continues to require a non-empty phone value, but no longer
-- enforces a country code, prefix, length, or repeated-digit pattern.
