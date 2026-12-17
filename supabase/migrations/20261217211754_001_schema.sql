create extension if not exists postgis with schema extensions;
create extension if not exists btree_gist with schema extensions;
create schema if not exists private;

create type public.user_role as enum ('customer','barber','admin');
create type public.user_status as enum ('active','suspended');
create type public.approval_status as enum ('pending','approved','rejected');
create type public.appointment_status as enum ('pending','accepted','rejected','cancelled','expired','completed','no_show');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  role public.user_role not null default 'customer',
  status public.user_status not null default 'active',
  latitude double precision,
  longitude double precision,
  search_radius_km int not null default 5 check (search_radius_km between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.barber_shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null,
  description text,
  address text not null,
  phone text,
  location extensions.geography(Point,4326) not null,
  approval_status public.approval_status not null default 'pending',
  is_active boolean not null default true,
  avg_rating numeric(3,2) not null default 0,
  review_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index barber_shops_location_idx on public.barber_shops using gist (location);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barber_shops(id) on delete cascade,
  name text not null,
  price numeric(10,2) not null check (price >= 0),
  duration_min int not null check (duration_min between 5 and 480),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index services_shop_idx on public.services(shop_id);

create table public.working_hours (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barber_shops(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  open_time time not null,
  close_time time not null,
  check (close_time > open_time),
  unique (shop_id, day_of_week)
);

create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barber_shops(id) on delete cascade,
  start_time timestamptz not null,
  end_time timestamptz not null,
  reason text,
  check (end_time > start_time)
);
create index time_off_shop_idx on public.time_off(shop_id, start_time);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  shop_id uuid not null references public.barber_shops(id) on delete cascade,
  start_time timestamptz not null,
  end_time timestamptz not null,
  total_price numeric(10,2) not null default 0,
  total_duration_min int not null,
  status public.appointment_status not null default 'pending',
  reason text,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time),
  constraint appointments_no_overlap exclude using gist (
    shop_id extensions.gist_uuid_ops with =,
    tstzrange(start_time, end_time) with &&
  ) where (status in ('accepted','completed','no_show'))
);
create index appointments_shop_idx on public.appointments(shop_id, start_time);
create index appointments_customer_idx on public.appointments(customer_id, start_time);
create index appointments_status_idx on public.appointments(status);

create table public.appointment_services (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  service_name text not null,
  price numeric(10,2) not null,
  duration_min int not null
);
create index appointment_services_idx on public.appointment_services(appointment_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  shop_id uuid not null references public.barber_shops(id) on delete cascade,
  reviewer_name text not null default '',
  rating smallint not null check (rating between 1 and 5),
  comment text,
  reported boolean not null default false,
  created_at timestamptz not null default now()
);
create index reviews_shop_idx on public.reviews(shop_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  message text not null,
  appointment_id uuid references public.appointments(id) on delete set null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create table public.appointment_status_history (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid,
  changed_at timestamptz not null default now()
);
create index status_history_idx on public.appointment_status_history(appointment_id, changed_at);
