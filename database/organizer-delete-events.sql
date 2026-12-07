-- Allow authenticated organizers to delete only their own events.
-- Existing booking/ticket foreign keys remain in place to protect booking history.

grant delete on table public.events to authenticated;

drop policy if exists organizer_delete_own_events on public.events;

create policy organizer_delete_own_events
on public.events
for delete
to authenticated
using (
  exists (
    select 1
    from public.organizers o
    where o.id = events.organizer_id
      and o.user_id = auth.uid()
  )
);
