create function public.nearby_barbers(
  p_lat double precision, p_lng double precision, p_radius_km int default 5,
  p_min_rating numeric default 0, p_max_price numeric default null, p_service text default null)
returns table (id uuid, name text, address text, phone text, avg_rating numeric, review_count int,
  min_price numeric, distance_km double precision, lat double precision, lng double precision)
language sql stable set search_path = public, extensions as $$
  select s.id, s.name, s.address, s.phone, s.avg_rating, s.review_count,
    (select min(v.price) from public.services v where v.shop_id = s.id and v.is_active),
    round((st_distance(s.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography) / 1000)::numeric, 2)::double precision,
    st_y(s.location::geometry), st_x(s.location::geometry)
  from public.barber_shops s
  where s.approval_status = 'approved' and s.is_active
    and st_dwithin(s.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, least(greatest(p_radius_km, 1), 20) * 1000)
    and s.avg_rating >= p_min_rating
    and (p_max_price is null or exists (select 1 from public.services v where v.shop_id = s.id and v.is_active and v.price <= p_max_price))
    and (p_service is null or exists (select 1 from public.services v where v.shop_id = s.id and v.is_active and v.name ilike '%' || p_service || '%'))
  order by 8
  limit 50;
$$;

create function public.available_slots(p_shop_id uuid, p_date date, p_duration_min int)
returns table (slot_start timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_open time; v_close time; v_dow int := extract(dow from p_date)::int;
begin
  if (select auth.uid()) is null then raise exception 'Not authenticated'; end if;
  if p_duration_min is null or p_duration_min < 5 then return; end if;
  if not exists (select 1 from public.barber_shops where id = p_shop_id and approval_status = 'approved' and is_active) then return; end if;
  select w.open_time, w.close_time into v_open, v_close from public.working_hours w where w.shop_id = p_shop_id and w.day_of_week = v_dow;
  if v_open is null then return; end if;
  return query
  select g.t from generate_series(
      (p_date + v_open) at time zone 'Asia/Karachi',
      (p_date + v_close) at time zone 'Asia/Karachi' - make_interval(mins => p_duration_min),
      interval '15 minutes') as g(t)
  where g.t > now()
    and not exists (select 1 from public.time_off o where tstzrange(o.start_time, o.end_time) && tstzrange(g.t, g.t + make_interval(mins => p_duration_min)))
    and not exists (select 1 from public.appointments a where a.shop_id = p_shop_id and a.status in ('accepted','completed','no_show')
      and tstzrange(a.start_time, a.end_time) && tstzrange(g.t, g.t + make_interval(mins => p_duration_min)))
  order by g.t;
end $$;

create function public.create_appointment(p_shop_id uuid, p_service_ids uuid[], p_start timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_owner uuid; v_n int; v_distinct int; v_dur int; v_price numeric; v_end timestamptz; v_id uuid; v_pending int;
begin
  if v_uid is null or not private.current_role_is('customer') then raise exception 'Only active customers can book'; end if;
  select owner_id into v_owner from public.barber_shops where id = p_shop_id and approval_status = 'approved' and is_active;
  if v_owner is null then raise exception 'Barber shop is not available'; end if;
  if p_service_ids is null or cardinality(p_service_ids) = 0 then raise exception 'Select at least one service'; end if;
  select count(distinct x) into v_distinct from unnest(p_service_ids) x;
  select count(*), sum(duration_min), sum(price) into v_n, v_dur, v_price
    from public.services where shop_id = p_shop_id and is_active and id = any (p_service_ids);
  if v_n <> v_distinct then raise exception 'Invalid service selection'; end if;
  if p_start <= now() then raise exception 'Choose a future time'; end if;
  select count(*) into v_pending from public.appointments where customer_id = v_uid and status = 'pending';
  if v_pending >= 3 then raise exception 'You can have at most 3 pending requests'; end if;
  if not exists (select 1 from public.available_slots(p_shop_id, (p_start at time zone 'Asia/Karachi')::date, v_dur) s where s.slot_start = p_start) then
    raise exception 'This time slot is not available';
  end if;
  v_end := p_start + make_interval(mins => v_dur);
  insert into public.appointments (customer_id, shop_id, start_time, end_time, total_price, total_duration_min)
    values (v_uid, p_shop_id, p_start, v_end, v_price, v_dur) returning id into v_id;
  insert into public.appointment_services (appointment_id, service_id, service_name, price, duration_min)
    select v_id, s.id, s.name, s.price, s.duration_min from public.services s where s.id = any (p_service_ids);
  insert into public.notifications (user_id, type, message, appointment_id)
    values (v_owner, 'new_request', 'New appointment request', v_id);
  return v_id;
end $$;

create function public.respond_to_appointment(p_id uuid, p_accept boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_a public.appointments%rowtype; v_uid uuid := (select auth.uid());
begin
  select a.* into v_a from public.appointments a join public.barber_shops s on s.id = a.shop_id
    where a.id = p_id and s.owner_id = v_uid for update of a;
  if not found then raise exception 'Appointment not found'; end if;
  if v_a.status <> 'pending' then raise exception 'Request is no longer pending'; end if;
  if v_a.start_time <= now() then raise exception 'This request has expired'; end if;
  if p_accept then
    begin
      update public.appointments set status = 'accepted', responded_at = now() where id = p_id;
    exception when exclusion_violation then
      raise exception 'This slot overlaps another accepted appointment';
    end;
    with rej as (
      update public.appointments set status = 'rejected', reason = 'Slot no longer available', responded_at = now()
      where shop_id = v_a.shop_id and status = 'pending' and id <> p_id
        and tstzrange(start_time, end_time) && tstzrange(v_a.start_time, v_a.end_time)
      returning id, customer_id)
    insert into public.notifications (user_id, type, message, appointment_id)
      select customer_id, 'appointment_rejected', 'Your request was declined because the slot was taken', id from rej;
    insert into public.notifications (user_id, type, message, appointment_id)
      values (v_a.customer_id, 'appointment_accepted', 'Your appointment was accepted', p_id);
  else
    update public.appointments set status = 'rejected', reason = coalesce(nullif(p_reason,''), 'Declined by barber'), responded_at = now() where id = p_id;
    insert into public.notifications (user_id, type, message, appointment_id)
      values (v_a.customer_id, 'appointment_rejected', 'Your appointment request was declined', p_id);
  end if;
end $$;

create function public.cancel_appointment(p_id uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_a public.appointments%rowtype; v_uid uuid := (select auth.uid()); v_owner uuid;
begin
  select * into v_a from public.appointments where id = p_id for update;
  if not found then raise exception 'Appointment not found'; end if;
  select owner_id into v_owner from public.barber_shops where id = v_a.shop_id;
  if v_uid = v_a.customer_id then
    if v_a.status not in ('pending','accepted') then raise exception 'This appointment cannot be cancelled'; end if;
    if v_a.start_time < now() + interval '2 hours' then raise exception 'Cancellation closes 2 hours before the appointment'; end if;
    update public.appointments set status = 'cancelled', reason = coalesce(nullif(p_reason,''), 'Cancelled by customer') where id = p_id;
    insert into public.notifications (user_id, type, message, appointment_id) values (v_owner, 'appointment_cancelled', 'A customer cancelled an appointment', p_id);
  elsif v_uid = v_owner then
    if v_a.status <> 'accepted' then raise exception 'Only accepted appointments can be cancelled by the barber'; end if;
    update public.appointments set status = 'cancelled', reason = coalesce(nullif(p_reason,''), 'Cancelled by barber') where id = p_id;
    insert into public.notifications (user_id, type, message, appointment_id) values (v_a.customer_id, 'appointment_cancelled', 'The barber cancelled your appointment', p_id);
  else
    raise exception 'Not allowed';
  end if;
end $$;

create function public.complete_appointment(p_id uuid, p_outcome text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_a public.appointments%rowtype; v_uid uuid := (select auth.uid());
begin
  if p_outcome not in ('completed','no_show') then raise exception 'Invalid outcome'; end if;
  select a.* into v_a from public.appointments a join public.barber_shops s on s.id = a.shop_id
    where a.id = p_id and s.owner_id = v_uid for update of a;
  if not found then raise exception 'Appointment not found'; end if;
  if v_a.status <> 'accepted' then raise exception 'Only accepted appointments can be closed'; end if;
  if v_a.start_time > now() then raise exception 'The appointment time has not started yet'; end if;
  update public.appointments set status = p_outcome::public.appointment_status where id = p_id;
  insert into public.notifications (user_id, type, message, appointment_id) values (v_a.customer_id,
    case when p_outcome = 'completed' then 'appointment_completed' else 'appointment_no_show' end,
    case when p_outcome = 'completed' then 'Your appointment is completed. Please leave a review' else 'You were marked as a no-show' end, p_id);
end $$;

create function public.expire_pending_appointments()
returns void language plpgsql security definer set search_path = '' as $$
begin
  with ex as (
    update public.appointments set status = 'expired', reason = 'No response from the barber', responded_at = now()
    where status = 'pending' and (created_at < now() - interval '2 hours' or start_time <= now())
    returning id, customer_id)
  insert into public.notifications (user_id, type, message, appointment_id)
    select customer_id, 'appointment_expired', 'Your request expired because the barber did not respond in time', id from ex;
end $$;

create function public.report_review(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Not authenticated'; end if;
  update public.reviews set reported = true where id = p_id;
end $$;

create function public.admin_dashboard_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return jsonb_build_object(
    'customers', (select count(*) from public.profiles where role = 'customer'),
    'barbers', (select count(*) from public.profiles where role = 'barber'),
    'shops_pending', (select count(*) from public.barber_shops where approval_status = 'pending'),
    'shops_approved', (select count(*) from public.barber_shops where approval_status = 'approved'),
    'appointments', coalesce((select jsonb_object_agg(status, c) from (select status::text, count(*) c from public.appointments group by status) t), '{}'::jsonb),
    'reported_reviews', (select count(*) from public.reviews where reported));
end $$;
