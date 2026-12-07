-- TripNest in-app notifications
-- Safe to run once in Supabase SQL Editor. Does not alter booking or ticket records.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete cascade,
  notification_type text not null,
  title text not null,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_recipient_created_idx
  on public.notifications(recipient_user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "Users can read their own notifications" on public.notifications;
create policy "Users can read their own notifications"
  on public.notifications for select
  to authenticated
  using (recipient_user_id = auth.uid());

drop policy if exists "Users can mark their own notifications as read" on public.notifications;
create policy "Users can mark their own notifications as read"
  on public.notifications for update
  to authenticated
  using (recipient_user_id = auth.uid())
  with check (recipient_user_id = auth.uid());

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create or replace function public.create_booking_notifications()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_title text;
  v_organizer_user_id uuid;
begin
  select e.title, o.user_id
    into v_event_title, v_organizer_user_id
  from public.events e
  left join public.organizers o on o.id = e.organizer_id
  where e.id = new.event_id;

  if v_event_title is null then
    v_event_title := 'your TripNest experience';
  end if;

  insert into public.notifications (
    recipient_user_id, event_id, booking_id, notification_type, title, message
  ) values (
    new.user_id,
    new.event_id,
    new.id,
    'booking_confirmed',
    'Booking received',
    'Your booking ' || coalesce(new.booking_reference, '') || ' for "' || v_event_title || '" has been received.'
  );

  if v_organizer_user_id is not null and v_organizer_user_id <> new.user_id then
    insert into public.notifications (
      recipient_user_id, event_id, booking_id, notification_type, title, message
    ) values (
      v_organizer_user_id,
      new.event_id,
      new.id,
      'new_booking',
      'New booking received',
      'A new booking ' || coalesce(new.booking_reference, '') || ' was made for "' || v_event_title || '".'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_create_booking_notifications on public.bookings;
create trigger trg_create_booking_notifications
after insert on public.bookings
for each row
execute function public.create_booking_notifications();
