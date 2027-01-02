-- Opt-in registration for published events. Existing external registration links are untouched.
begin;

alter table public.events
  add column if not exists bookings_enabled boolean not null default false,
  add column if not exists capacity integer check (capacity is null or capacity > 0);

create table public.event_bookings (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  booking_name text not null check (char_length(booking_name) between 1 and 120),
  booking_email text not null check (char_length(booking_email) between 3 and 320),
  booking_phone text check (char_length(booking_phone) <= 50),
  notes text check (char_length(notes) <= 1000),
  status text not null default 'pending' check (status in ('pending','confirmed','waitlisted','cancelled')),
  booked_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_title text,
  unique(event_id, user_id)
);
create index event_bookings_user_idx on public.event_bookings(user_id, booked_at desc);
create index event_bookings_status_idx on public.event_bookings(event_id, status);

alter table public.event_bookings enable row level security;
revoke all on public.event_bookings from public, anon, authenticated;
grant select on public.event_bookings to authenticated;
create policy read_event_bookings on public.event_bookings for select to authenticated using (
  user_id = auth.uid()
  or exists (select 1 from public.events e where e.id = event_id and e.created_by = auth.uid())
  or exists (select 1 from public.app_admins a where a.user_id = auth.uid())
);

-- Serialize requests, status changes and settings changes against the same parent.
-- Identity and contact email come from the signed-in account, never from a form.
create function public.change_event_booking(
  p_event uuid, p_booking uuid, p_status text, p_previous text default null,
  p_name text default null, p_phone text default null, p_notes text default null
) returns public.event_bookings
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  attendee_email text;
  target public.events%rowtype;
  booking public.event_bookings%rowtype;
  manager boolean;
begin
  if actor is null then raise exception 'Sign in to continue.' using errcode='42501'; end if;
  select * into target from public.events where id=p_event for update;
  if not found then raise exception 'Event unavailable.'; end if;
  manager := coalesce(target.created_by=actor,false) or exists(select 1 from public.app_admins where user_id=actor);
  if p_booking is null then
    if p_status is distinct from 'pending' or target.status <> 'published'
      or target.starts_at <= now() or not target.bookings_enabled then
      raise exception 'This event is not accepting requests.';
    end if;
    select email into attendee_email from auth.users where id=actor;
    insert into public.event_bookings as b (event_id,user_id,booking_name,booking_email,booking_phone,notes)
      values(p_event,actor,coalesce(nullif(trim(p_name),''),left(attendee_email,120)),attendee_email,
        nullif(trim(p_phone),''),nullif(trim(p_notes),''))
      on conflict (event_id,user_id) do update set
        status='pending', booking_name=excluded.booking_name, booking_email=excluded.booking_email,
        booking_phone=excluded.booking_phone, notes=excluded.notes, booked_at=now(), updated_at=now(),
        cancelled_at=null, cancelled_title=null
      where b.status='cancelled'
      returning * into booking;
    if not found then raise exception 'You already have a booking for this event.'; end if;
    return booking;
  end if;

  select * into booking from public.event_bookings where id=p_booking and event_id=p_event for update;
  if not found or not (manager or (booking.user_id=actor and p_status='cancelled')) then
    raise exception 'Access denied.' using errcode='42501';
  end if;
  if p_status is null or p_status not in ('confirmed','waitlisted','cancelled')
    or booking.status='cancelled' or booking.status is distinct from p_previous or booking.status=p_status then
    raise exception 'Booking changed. Refresh and try again.';
  end if;
  if p_status <> 'cancelled' and (target.status <> 'published' or target.starts_at <= now()) then
    raise exception 'This event is no longer open.';
  end if;
  if p_status='confirmed' and target.capacity is not null and
    (select count(*) from public.event_bookings where event_id=p_event and status='confirmed') >= target.capacity then
    raise exception 'This event is full.';
  end if;
  update public.event_bookings set status=p_status, updated_at=now(),
    cancelled_at=case when p_status='cancelled' then now() end
    where id=booking.id returning * into booking;
  return booking;
end $$;

revoke all on function public.change_event_booking(uuid,uuid,text,text,text,text,text) from public,anon;
grant execute on function public.change_event_booking(uuid,uuid,text,text,text,text,text) to authenticated;

-- An attendee can request a place or withdraw. Only managers can confirm places.
-- A row lock also protects confirmations submitted through the existing training editor.
create function public.guard_training_booking() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  offering public.training_sessions%rowtype;
  manager boolean;
begin
  select * into offering from public.training_sessions where id=new.session_id for update;
  if tg_op='UPDATE' and (new.user_id<>old.user_id or new.session_id<>old.session_id or new.id<>old.id) then
    raise exception 'Booking identity cannot be changed.';
  end if;
  if actor is not null then
    manager := exists(select 1 from public.app_admins where user_id=actor) or exists(
      select 1 from public.training_courses c join public.consultants p on p.id=c.consultant_id
      where c.id=offering.course_id and actor in (p.user_id,p.claimed_by)
    );
    if tg_op='INSERT' or (old.status='cancelled' and new.status='pending') then
      if new.user_id<>actor or new.status<>'pending' or not offering.bookings_enabled
        or offering.status<>'scheduled' or offering.starts_at<=now()
        or not exists(select 1 from public.training_courses where id=offering.course_id and status='published') then
        raise exception 'This session is not accepting booking requests.';
      end if;
      new.booking_email := (select email from auth.users where id=actor);
      new.booked_at := now();
    elsif old.status='cancelled' and new.status<>'cancelled' then
      raise exception 'The attendee must request another place.';
    elsif not manager and (new.user_id<>actor or new.status<>'cancelled') then
      raise exception 'Access denied.' using errcode='42501';
    elsif new.booking_email is distinct from old.booking_email then
      raise exception 'Booking email cannot be changed.';
    end if;
  end if;
  if new.status='confirmed' and offering.capacity is not null and
    (select count(*) from public.training_session_bookings where session_id=new.session_id
      and status='confirmed' and id<>new.id) >= offering.capacity then
    raise exception 'Session is already at capacity.';
  end if;
  return new;
end $$;
revoke all on function public.guard_training_booking() from public,anon,authenticated;
create trigger guard_training_booking before insert or update on public.training_session_bookings
  for each row execute function public.guard_training_booking();

-- Cancel one date, never an entire course. Keep a title for the attendee even if
-- the listing becomes invisible under the public calendar's published-only policy.
create function public.cancel_calendar_listing(p_kind text, p_id uuid)
returns table (recipient text, listing_title text)
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  admin boolean;
  label text;
begin
  if actor is null then raise exception 'Sign in to continue.' using errcode='42501'; end if;
  admin := exists (select 1 from public.app_admins where user_id=actor);
  if p_kind='event' then
    update public.events e set status='cancelled', bookings_enabled=false,
      updated_by=actor, updated_at=now()
    where e.id=p_id and e.starts_at>now() and e.status='published' and (admin or e.created_by=actor)
    returning e.title into label;
    if not found then raise exception 'Event unavailable.' using errcode='42501'; end if;
    return query
      update public.event_bookings b set status='cancelled', cancelled_at=now(),
        updated_at=now(), cancelled_title=label
      where b.event_id=p_id and b.status<>'cancelled'
      returning b.booking_email, label;
  elsif p_kind='training' then
    update public.training_sessions s set status='cancelled', bookings_enabled=false
    from public.training_courses c join public.consultants p on p.id=c.consultant_id
    where s.id=p_id and s.course_id=c.id and s.starts_at>now() and s.status='scheduled'
      and (admin or actor in (p.user_id,p.claimed_by))
    returning c.title into label;
    if not found then raise exception 'Session unavailable.' using errcode='42501'; end if;
    return query
      update public.training_session_bookings b set status='cancelled', cancelled_at=now(), updated_at=now(),
        metadata=coalesce(b.metadata,'{}'::jsonb) || jsonb_build_object('cancelled_title',label)
      where b.session_id=p_id and b.status<>'cancelled'
      returning b.booking_email, label;
  else
    raise exception 'Unknown listing type.';
  end if;
end $$;
revoke all on function public.cancel_calendar_listing(text,uuid) from public,anon;
grant execute on function public.cancel_calendar_listing(text,uuid) to authenticated;

-- The older training manager deletes sessions (also via course deletion).
-- Do not let its cascading delete silently remove upcoming reservations.
create function public.guard_booked_session_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and old.starts_at > now() and exists (
    select 1 from public.training_session_bookings where session_id=old.id and status<>'cancelled'
  ) then
    raise exception 'This session has bookings. Cancel the date in What’s On before deleting it.';
  end if;
  return old;
end $$;
revoke all on function public.guard_booked_session_delete() from public,anon,authenticated;
create trigger guard_booked_session_delete before delete on public.training_sessions
  for each row execute function public.guard_booked_session_delete();

create function public.calendar_capacity_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare seats integer;
begin
  if new.capacity is null or new.capacity is not distinct from old.capacity then return new; end if;
  if tg_table_name='events' then
    select count(*) into seats from public.event_bookings where event_id=new.id and status='confirmed';
  else
    select count(*) into seats from public.training_session_bookings where session_id=new.id and status='confirmed';
  end if;
  if seats > new.capacity then raise exception 'Capacity cannot be below the confirmed count.'; end if;
  return new;
end $$;
revoke all on function public.calendar_capacity_guard() from public,anon,authenticated;
create trigger event_capacity_guard before update of capacity on public.events
  for each row execute function public.calendar_capacity_guard();
create trigger training_capacity_guard before update of capacity on public.training_sessions
  for each row execute function public.calendar_capacity_guard();

-- Only aggregate availability for public listings, respecting the provider's display preference.
create function public.calendar_availability(p_kind text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  places integer;
  display_mode text := 'remaining_places';
begin
  if p_kind='training' then
    select s.capacity-(select count(*) from public.training_session_bookings b where b.session_id=s.id and b.status='confirmed'),
      s.availability_display into places, display_mode
      from public.training_sessions s join public.training_courses c on c.id=s.course_id
      where s.id=p_id and s.bookings_enabled and s.status='scheduled' and c.status='published';
  elsif p_kind='event' then
    select e.capacity-(select count(*) from public.event_bookings b where b.event_id=e.id and b.status='confirmed')
      into places from public.events e where e.id=p_id and e.bookings_enabled and e.status='published';
  else return null;
  end if;
  if not found then return null; end if;
  return jsonb_build_object('hasAvailability', places is null or places>0,
    'remainingPlaces', case when display_mode='remaining_places' and places is not null then greatest(0,places) end,
    'displayMode', display_mode);
end $$;
revoke all on function public.calendar_availability(text,uuid) from public;
grant execute on function public.calendar_availability(text,uuid) to anon,authenticated;

commit;
