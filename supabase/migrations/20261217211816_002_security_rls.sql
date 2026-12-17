-- helper functions (private schema, not exposed through the API)
create function private.current_role_is(r public.user_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = r and p.status = 'active');
$$;
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$ select private.current_role_is('admin'); $$;
create function private.owns_shop(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.barber_shops s where s.id = p_shop and s.owner_id = (select auth.uid()));
$$;
create function private.shop_visible(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.barber_shops s where s.id = p_shop
    and ((s.approval_status = 'approved' and s.is_active) or s.owner_id = (select auth.uid()) or private.is_admin()));
$$;
create function private.barber_sees_customer(p_customer uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.appointments a join public.barber_shops s on s.id = a.shop_id
    where a.customer_id = p_customer and s.owner_id = (select auth.uid()));
$$;

-- triggers
create function private.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function private.touch_updated_at();
create trigger shops_touch before update on public.barber_shops for each row execute function private.touch_updated_at();
create trigger appointments_touch before update on public.appointments for each row execute function private.touch_updated_at();

create function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), nullif(new.raw_user_meta_data->>'phone',''),
    case when new.raw_user_meta_data->>'role' = 'barber' then 'barber'::public.user_role else 'customer'::public.user_role end);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

create function private.guard_profile_update() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not private.is_admin() then
    if new.role is distinct from old.role or new.status is distinct from old.status then
      raise exception 'You cannot change role or status';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles for each row execute function private.guard_profile_update();

create function private.guard_shop_update() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then return new; end if;
  if (select auth.uid()) is not null and not private.is_admin() then
    if new.approval_status is distinct from old.approval_status or new.avg_rating is distinct from old.avg_rating
       or new.review_count is distinct from old.review_count or new.owner_id is distinct from old.owner_id then
      raise exception 'You cannot change approval, rating or owner';
    end if;
  end if;
  return new;
end $$;
create trigger shops_guard before update on public.barber_shops for each row execute function private.guard_shop_update();

create function private.log_status() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.appointment_status_history (appointment_id, old_status, new_status, changed_by)
    values (new.id, null, new.status::text, (select auth.uid()));
  elsif new.status is distinct from old.status then
    insert into public.appointment_status_history (appointment_id, old_status, new_status, changed_by)
    values (new.id, old.status::text, new.status::text, (select auth.uid()));
  end if;
  return new;
end $$;
create trigger appointments_log after insert or update on public.appointments for each row execute function private.log_status();

create function private.fill_reviewer_name() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select coalesce(nullif(split_part(p.full_name,' ',1),''),'Customer') into new.reviewer_name from public.profiles p where p.id = new.customer_id;
  return new;
end $$;
create trigger reviews_name before insert on public.reviews for each row execute function private.fill_reviewer_name();

create function private.refresh_shop_rating() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_shop uuid := coalesce(new.shop_id, old.shop_id);
begin
  update public.barber_shops s set
    avg_rating = coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r where r.shop_id = v_shop), 0),
    review_count = (select count(*) from public.reviews r where r.shop_id = v_shop)
  where s.id = v_shop;
  return null;
end $$;
create trigger reviews_rating after insert or delete on public.reviews for each row execute function private.refresh_shop_rating();

-- row level security
alter table public.profiles enable row level security;
alter table public.barber_shops enable row level security;
alter table public.services enable row level security;
alter table public.working_hours enable row level security;
alter table public.time_off enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_services enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.appointment_status_history enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_admin() or private.barber_sees_customer(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) or private.is_admin()) with check (id = (select auth.uid()) or private.is_admin());

create policy shops_select on public.barber_shops for select to authenticated
  using ((approval_status = 'approved' and is_active) or owner_id = (select auth.uid()) or private.is_admin());
create policy shops_insert on public.barber_shops for insert to authenticated
  with check (owner_id = (select auth.uid()) and private.current_role_is('barber') and approval_status = 'pending');
create policy shops_update on public.barber_shops for update to authenticated
  using (owner_id = (select auth.uid()) or private.is_admin()) with check (owner_id = (select auth.uid()) or private.is_admin());
create policy shops_delete on public.barber_shops for delete to authenticated using (private.is_admin());

create policy services_select on public.services for select to authenticated using (private.shop_visible(shop_id));
create policy services_write on public.services for all to authenticated
  using (private.owns_shop(shop_id)) with check (private.owns_shop(shop_id));

create policy hours_select on public.working_hours for select to authenticated using (private.shop_visible(shop_id));
create policy hours_write on public.working_hours for all to authenticated
  using (private.owns_shop(shop_id)) with check (private.owns_shop(shop_id));

create policy timeoff_owner on public.time_off for all to authenticated
  using (private.owns_shop(shop_id)) with check (private.owns_shop(shop_id));

create policy appointments_select on public.appointments for select to authenticated
  using (customer_id = (select auth.uid()) or private.owns_shop(shop_id) or private.is_admin());

create policy appt_services_select on public.appointment_services for select to authenticated
  using (exists (select 1 from public.appointments a where a.id = appointment_id));
create policy history_select on public.appointment_status_history for select to authenticated
  using (exists (select 1 from public.appointments a where a.id = appointment_id));

create policy reviews_select on public.reviews for select to authenticated using (true);
create policy reviews_insert on public.reviews for insert to authenticated
  with check (customer_id = (select auth.uid()) and exists (
    select 1 from public.appointments a where a.id = appointment_id and a.customer_id = (select auth.uid())
      and a.status = 'completed' and a.shop_id = reviews.shop_id));
create policy reviews_admin_delete on public.reviews for delete to authenticated using (private.is_admin());

create policy notifications_select on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- grants: only signed-in users reach data; writes that need business rules go through functions
revoke all on all tables in schema public from anon;
revoke insert, update, delete on public.appointments, public.appointment_services, public.appointment_status_history, public.notifications from authenticated;
grant update (is_read) on public.notifications to authenticated;
revoke update on public.reviews from authenticated;
revoke all on all functions in schema private from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.current_role_is(public.user_role), private.is_admin(), private.owns_shop(uuid), private.shop_visible(uuid), private.barber_sees_customer(uuid) to authenticated;
