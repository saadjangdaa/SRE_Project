-- lock down RPC functions: only signed-in users; expiry job is internal only
revoke execute on all functions in schema public from public, anon;
revoke execute on function public.expire_pending_appointments() from authenticated;
grant execute on function public.nearby_barbers(double precision,double precision,int,numeric,numeric,text),
  public.available_slots(uuid,date,int), public.create_appointment(uuid,uuid[],timestamptz),
  public.respond_to_appointment(uuid,boolean,text), public.cancel_appointment(uuid,text),
  public.complete_appointment(uuid,text), public.report_review(uuid), public.admin_dashboard_stats() to authenticated;
grant execute on function public.expire_pending_appointments() to service_role;

-- merge overlapping permissive policies
drop policy services_write on public.services;
create policy services_insert on public.services for insert to authenticated with check (private.owns_shop(shop_id));
create policy services_update on public.services for update to authenticated using (private.owns_shop(shop_id)) with check (private.owns_shop(shop_id));
create policy services_delete on public.services for delete to authenticated using (private.owns_shop(shop_id));
drop policy hours_write on public.working_hours;
create policy hours_insert on public.working_hours for insert to authenticated with check (private.owns_shop(shop_id));
create policy hours_update on public.working_hours for update to authenticated using (private.owns_shop(shop_id)) with check (private.owns_shop(shop_id));
create policy hours_delete on public.working_hours for delete to authenticated using (private.owns_shop(shop_id));

-- missing FK indexes
create index appointment_services_service_idx on public.appointment_services(service_id);
create index notifications_appointment_idx on public.notifications(appointment_id);
create index reviews_customer_idx on public.reviews(customer_id);

-- realtime for live barber/customer updates
alter publication supabase_realtime add table public.appointments, public.notifications;

-- expiry every 5 minutes
create extension if not exists pg_cron;
select cron.schedule('expire-pending-appointments', '*/5 * * * *', $$select public.expire_pending_appointments()$$);
