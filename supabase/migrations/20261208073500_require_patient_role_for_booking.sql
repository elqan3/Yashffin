create or replace function public.book_appointment(p_doctor uuid, p_starts timestamptz)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_doc public.doctors%rowtype;
  v_slot smallint;
  v_local timestamp := p_starts at time zone 'Africa/Tripoli';
  v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not private.has_role(v_uid, 'patient'::public.app_role) then
    raise exception 'patient_account_required';
  end if;
  if v_uid = p_doctor then raise exception 'cannot_book_self'; end if;

  select * into v_doc
  from public.doctors
  where user_id = p_doctor and verification_status = 'verified';

  if not found then raise exception 'doctor_not_available'; end if;
  if p_starts <= now() or date_trunc('minute', p_starts) <> p_starts then
    raise exception 'invalid_time';
  end if;

  select av.slot_minutes into v_slot
  from public.availability av
  where av.doctor_id = p_doctor
    and av.weekday = extract(dow from v_local)::int
    and v_local::time >= av.start_time
    and v_local::time + make_interval(mins => av.slot_minutes) <= av.end_time
    and mod((extract(epoch from (v_local::time - av.start_time)) / 60)::int, av.slot_minutes) = 0
  limit 1;

  if v_slot is null then raise exception 'slot_not_offered'; end if;

  begin
    insert into public.appointments (patient_id, doctor_id, starts_at, ends_at, price)
    values (v_uid, p_doctor, p_starts, p_starts + make_interval(mins => v_slot), v_doc.consultation_price)
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'slot_taken';
  end;

  insert into public.notifications (user_id, title, body)
  values (p_doctor, 'حجز جديد', 'تم حجز موعد جديد معك');

  return v_id;
end
$function$;
