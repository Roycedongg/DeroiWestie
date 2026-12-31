-- Apply after grooming.sql in staging first. Duplicate appointments must be reviewed, never silently removed.
begin;
set local lock_timeout = '5s';
alter table public.grooming_sessions add column if not exists staff_ids text[] not null default '{}';
alter table public.grooming_sessions add column if not exists collected_at timestamptz;
create table if not exists public.grooming_staff (
 id uuid primary key default gen_random_uuid(),
 login text unique not null check(login = lower(login) and login <> 'owner'),
 name text not null, password_hash text not null, active boolean not null default true,
 permissions text[] not null default '{}', rate integer not null check(rate between 0 and 10000),
 revision uuid not null default gen_random_uuid()
);
create table if not exists public.grooming_staff_history(
 id bigint generated always as identity primary key, staff_id uuid not null, changed_at timestamptz default now(), details jsonb not null
);
create or replace function public.grooming_log_staff() returns trigger language plpgsql set search_path = public as $$
begin
 insert into grooming_staff_history(staff_id,details) values(new.id,to_jsonb(new)-'password_hash');
 return new;
end $$;
drop trigger if exists grooming_staff_log on public.grooming_staff;
create trigger grooming_staff_log after insert or update on public.grooming_staff for each row execute function public.grooming_log_staff();
create unique index if not exists grooming_booking_dog on public.grooming_sessions(square_booking_id,dog_id) where square_booking_id is not null and status <> 'cancelled';
alter table public.grooming_dogs add column if not exists archived_at timestamptz;
create table if not exists public.grooming_reports(
 id uuid primary key default gen_random_uuid(), session_id uuid not null references public.grooming_sessions(id),
 path text not null unique, published_at timestamptz, author text not null, created_at timestamptz default now()
);
create index if not exists grooming_reports_session on public.grooming_reports(session_id,published_at desc);
create table if not exists public.grooming_ledger (
 id text primary key, revision int not null default 0, data jsonb not null default '{}'
);
insert into public.grooming_ledger(id) values ('store') on conflict do nothing;
create table if not exists public.grooming_messages(
 id uuid primary key default gen_random_uuid(), group_id uuid not null, kind text not null, target text not null,
 payload jsonb not null, due_at timestamptz not null default now(), state text not null default 'queued', provider_id text, created_at timestamptz default now(),
 unique(group_id,kind)
);
alter table public.grooming_staff enable row level security;
revoke all on public.grooming_staff from public, anon, authenticated;
grant all on public.grooming_staff to service_role;
alter table public.grooming_staff_history enable row level security;
revoke all on public.grooming_staff_history from public, anon, authenticated;
grant all on public.grooming_staff_history to service_role;
alter table public.grooming_reports enable row level security;
revoke all on public.grooming_reports from public, anon, authenticated;
grant all on public.grooming_reports to service_role;
alter table public.grooming_ledger enable row level security;
revoke all on public.grooming_ledger from public, anon, authenticated;
grant all on public.grooming_ledger to service_role;
alter table public.grooming_messages enable row level security;
revoke all on public.grooming_messages from public, anon, authenticated;
grant all on public.grooming_messages to service_role;
commit;
