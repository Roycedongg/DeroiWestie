-- DeRoi grooming progress + dog profile MVP
-- Run this in the Supabase SQL editor, then create a private storage bucket
-- named "grooming-photos" (or set SUPABASE_GROOMING_BUCKET).

create extension if not exists pgcrypto;

create table if not exists public.grooming_customers (
  id uuid primary key default gen_random_uuid(),
  square_customer_id text unique,
  name text not null,
  phone text,
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.grooming_dogs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.grooming_customers(id) on delete cascade,
  square_customer_id text,
  name text not null,
  breed text,
  age text,
  birthday date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.grooming_sessions (
  id uuid primary key default gen_random_uuid(),
  dog_id uuid not null references public.grooming_dogs(id) on delete cascade,
  customer_id uuid not null references public.grooming_customers(id) on delete cascade,
  square_booking_id text,
  square_customer_id text,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'checked_in', 'in_progress', 'ready', 'completed', 'cancelled')),
  started_at timestamptz,
  completed_at timestamptz,
  appointment_at timestamptz,
  client_token text not null unique,
  token_expires_at timestamptz,
  client_share_enabled boolean not null default true,
  internal_notes text,
  care_recommendations text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.grooming_updates (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.grooming_sessions(id) on delete cascade,
  status text,
  title text not null,
  body text,
  visible_to_client boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.grooming_photos (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.grooming_sessions(id) on delete cascade,
  storage_path text not null,
  category text not null,
  note text,
  visible_to_client boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.grooming_health_checks (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.grooming_sessions(id) on delete cascade,
  ears text,
  nails text,
  paw_pads text,
  skin text,
  teeth text,
  matting text,
  abnormalities text,
  vet_recommendation text,
  visible_to_client boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists grooming_dogs_customer_id_idx on public.grooming_dogs(customer_id);
create index if not exists grooming_sessions_dog_id_idx on public.grooming_sessions(dog_id);
create index if not exists grooming_sessions_customer_id_idx on public.grooming_sessions(customer_id);
create index if not exists grooming_sessions_client_token_idx on public.grooming_sessions(client_token);
create index if not exists grooming_updates_session_id_idx on public.grooming_updates(session_id, created_at);
create index if not exists grooming_photos_session_id_idx on public.grooming_photos(session_id, created_at);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists grooming_customers_updated_at on public.grooming_customers;
create trigger grooming_customers_updated_at
before update on public.grooming_customers
for each row execute function public.set_updated_at();

drop trigger if exists grooming_dogs_updated_at on public.grooming_dogs;
create trigger grooming_dogs_updated_at
before update on public.grooming_dogs
for each row execute function public.set_updated_at();

drop trigger if exists grooming_sessions_updated_at on public.grooming_sessions;
create trigger grooming_sessions_updated_at
before update on public.grooming_sessions
for each row execute function public.set_updated_at();

drop trigger if exists grooming_health_checks_updated_at on public.grooming_health_checks;
create trigger grooming_health_checks_updated_at
before update on public.grooming_health_checks
for each row execute function public.set_updated_at();

alter table public.grooming_customers enable row level security;
alter table public.grooming_dogs enable row level security;
alter table public.grooming_sessions enable row level security;
alter table public.grooming_updates enable row level security;
alter table public.grooming_photos enable row level security;
alter table public.grooming_health_checks enable row level security;

-- The Next.js server uses SUPABASE_SERVICE_ROLE_KEY and bypasses RLS.
-- Browser clients should not receive direct table credentials in this MVP.

alter publication supabase_realtime add table public.grooming_sessions;
alter publication supabase_realtime add table public.grooming_updates;
alter publication supabase_realtime add table public.grooming_photos;
alter publication supabase_realtime add table public.grooming_health_checks;
