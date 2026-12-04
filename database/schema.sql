-- TripNest initial database schema for Supabase (PostgreSQL)
-- Run only after creating a Supabase project and reviewing the schema.
create extension if not exists pgcrypto;

create type public.account_role as enum ('customer','organizer','admin');
create type public.event_kind as enum ('trip','event');
create type public.listing_status as enum ('draft','published','hidden','cancelled');
create type public.booking_status as enum ('pending','confirmed','cancelled','refunded');
create type public.ticket_status as enum ('valid','checked_in','cancelled','refunded');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  preferred_language text not null default 'en' check (preferred_language in ('en','ml')),
  role public.account_role not null default 'customer',
  created_at timestamptz not null default now()
);

create table public.organizers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  display_name text not null,
  description text,
  contact_email text,
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected','suspended')),
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.organizers(id),
  kind public.event_kind not null,
  title text not null,
  description text not null default '',
  location_name text not null,
  address text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  price_paise integer not null default 0 check (price_paise >= 0),
  capacity integer check (capacity is null or capacity > 0),
  poster_path text,
  status public.listing_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id),
  customer_id uuid not null references public.profiles(id),
  booking_reference text not null unique default upper(encode(gen_random_bytes(6),'hex')),
  quantity integer not null check (quantity > 0),
  subtotal_paise integer not null check (subtotal_paise >= 0),
  platform_fee_paise integer not null default 0 check (platform_fee_paise >= 0),
  total_paise integer not null check (total_paise >= 0),
  status public.booking_status not null default 'pending',
  payment_reference text,
  created_at timestamptz not null default now()
);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  attendee_name text not null,
  qr_token_hash text not null unique,
  status public.ticket_status not null default 'valid',
  checked_in_at timestamptz,
  checked_in_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id),
  event_id uuid references public.events(id),
  organizer_id uuid references public.organizers(id),
  category text not null,
  description text not null,
  evidence_paths text[] not null default '{}',
  status text not null default 'open' check (status in ('open','investigating','resolved','dismissed')),
  admin_notes text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index events_public_browse_idx on public.events(status, starts_at);
create index events_organizer_idx on public.events(organizer_id, created_at desc);
create index bookings_customer_idx on public.bookings(customer_id, created_at desc);
create index tickets_booking_idx on public.tickets(booking_id);

-- Enable RLS now. Policies are added in the next setup step after admin-role
-- and payment/check-in server functions are configured. Do not expose tables
-- publicly until those policies have been applied and tested.
alter table public.profiles enable row level security;
alter table public.organizers enable row level security;
alter table public.events enable row level security;
alter table public.bookings enable row level security;
alter table public.tickets enable row level security;
alter table public.complaints enable row level security;
