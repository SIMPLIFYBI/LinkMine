-- Step 1 of 2 (additive, safe before the app deploy). Nothing here removes access.
--
-- Jobs
--   * public.redact_contact_details(text) hides emails and phone numbers in free text.
--     Keep its patterns in step with lib/contactRedaction.mjs.
--   * public.jobs.public_description holds the description with contact details hidden,
--     for logged-out visitors.
--
-- Talent Hub
--   * talent_hub_profiles.public_id: a random ID for the public directory, so the worker's user
--     ID never reaches the browser. is_original_example marks the early example accounts.
--   * talent_hub_directory_profiles / _services / _experiences: the public shape. Role titles
--     with a rounded length of time (no employer names or dates), availability by month, and
--     headlines, bios and role descriptions with contact details hidden.
--   * talent_hub_favourite_public_ids() and talent_hub_set_favourite(): favourites by public_id.
--
-- Then deploy the app, then run 20270102_04_lock_down_contact_data.sql.

begin;

-- Contact redaction -------------------------------------------------------

create or replace function public.redact_contact_details(p_text text)
returns text
language sql
immutable
parallel safe
set search_path = pg_catalog
as $$
  select regexp_replace(
    regexp_replace(
      regexp_replace(
        p_text,
        '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[email hidden]', 'g'
      ),
      '\y1[38]00([ .-]?\d){6}\y', '[phone hidden]', 'g'
    ),
    '(\+\d|\(0|\m0)([ ().-]{0,2}\d){7,14}', '[phone hidden]', 'g'
  );
$$;

revoke all on function public.redact_contact_details(text) from public;
grant execute on function public.redact_contact_details(text) to anon, authenticated, service_role;

alter table public.jobs
  add column if not exists public_description text
  generated always as (public.redact_contact_details(description)) stored;

comment on column public.jobs.public_description is
  'Job description with email addresses and phone numbers hidden. Safe for logged-out visitors.';

-- Talent Hub public identity ----------------------------------------------

-- From 20261020_01_talent_hub_test_profiles.sql, which production never received. Repeated here
-- (idempotently) because the directory view and the profile API both read it.
alter table public.talent_hub_profiles
  add column if not exists is_test_profile boolean not null default false;

comment on column public.talent_hub_profiles.is_test_profile is
  'Administrator-only marker for seeded or generated Talent Hub profiles.';

alter table public.talent_hub_profiles
  add column if not exists public_id uuid not null default gen_random_uuid();

create unique index if not exists talent_hub_profiles_public_id_key
  on public.talent_hub_profiles (public_id);

comment on column public.talent_hub_profiles.public_id is
  'Random identifier used by the public Talent Hub directory instead of worker_id.';

alter table public.talent_hub_profiles
  add column if not exists is_original_example boolean not null default false;

comment on column public.talent_hub_profiles.is_original_example is
  'Early example accounts that predate is_test_profile. Mirrors lib/talentSamples.mjs.';

update public.talent_hub_profiles
set is_original_example = true
where not is_original_example
  and worker_id in (
    select unnest(array[
      'dfe09c51-0808-4f26-8826-b4046eaf7892',
      'f3e59516-949a-4e2d-8962-ef6643156a94',
      'fcd38c5d-6e6f-4644-a79e-3cc4a889886e',
      '269417c6-ddcf-49b2-a443-8f23322be834',
      '584fa795-e51e-41c5-bfd4-baf17a90ae37',
      '9229f003-4bd4-40af-851e-aeebdf8610ee',
      '966d33ce-c1f4-48b0-ad0e-cf663fde0629',
      'ccf09146-701e-4373-909e-72536f1d2fc8',
      '140cfe0d-2602-4e2b-a97c-4d384d9279b9',
      '1f5fbd0d-d3f9-4c74-88d3-59881b5c7959'
    ]::uuid[])
    union all
    select ('10000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid from generate_series(1, 15) n
    union all
    select ('8d1d53a9-c07a-4b26-bbb2-1000000000' || lpad(n::text, 2, '0'))::uuid from generate_series(1, 15) n
  );

-- Whole months from p_start to p_end, never negative.
create or replace function public.talent_hub_months_between(p_start date, p_end date)
returns integer
language sql
immutable
parallel safe
set search_path = pg_catalog
as $$
  select case
    when p_start is null or p_end is null then null
    else greatest(0, (extract(year from age(p_end, p_start)) * 12 + extract(month from age(p_end, p_start)))::integer)
  end;
$$;

revoke all on function public.talent_hub_months_between(date, date) from public;
grant execute on function public.talent_hub_months_between(date, date) to anon, authenticated, service_role;

-- Talent Hub directory views ----------------------------------------------
-- These run as their owner (security_invoker = false), like the views they replace, so they can
-- read private tables while anon cannot. Only public, approved profiles appear.

create or replace view public.talent_hub_directory_profiles
with (security_invoker = false) as
select
  profile.public_id,
  profile.talent_alias,
  public.redact_contact_details(profile.headline) as headline,
  case
    when length(redacted.bio) > 240 then rtrim(left(redacted.bio, 240)) || '…'
    else redacted.bio
  end as bio_preview,
  profile.location,
  profile.working_rights_slug,
  profile.opportunity_status,
  profile.avatar_background,
  coalesce(availability.available_now, false) as available_now,
  case
    when coalesce(availability.available_now, false) then null
    else date_trunc('month', availability.available_from)::date
  end as available_from_month,
  (profile.is_test_profile or profile.is_original_example) as is_example,
  profile.is_original_example,
  row_number() over (order by profile.created_at desc, profile.public_id)::integer as directory_rank
from public.talent_hub_profiles profile
cross join lateral (
  select public.redact_contact_details(nullif(btrim(profile.bio), '')) as bio
) redacted
left join public.worker_availability availability on availability.worker_id = profile.worker_id
where profile.visibility = 'public'
  and profile.status = 'approved';

create or replace view public.talent_hub_directory_services
with (security_invoker = false) as
select
  profile.public_id,
  service.name as service_name,
  service.slug as service_slug
from public.talent_hub_profiles profile
join public.worker_service_interests worker_service on worker_service.worker_id = profile.worker_id
join public.services service on service.id = worker_service.service_id
where profile.visibility = 'public'
  and profile.status = 'approved';

create or replace view public.talent_hub_directory_experiences
with (security_invoker = false) as
select
  ranked.public_id,
  ranked.role_title,
  ranked.description,
  ranked.is_current,
  ranked.duration_months,
  ranked.display_order
from (
  select
    profile.public_id,
    public.redact_contact_details(experience.role_title) as role_title,
    public.redact_contact_details(experience.description) as description,
    experience.is_current,
    public.talent_hub_months_between(
      experience.start_date,
      case when experience.is_current then (now() at time zone 'Australia/Perth')::date else experience.end_date end
    ) as duration_months,
    row_number() over (
      partition by experience.worker_id
      order by experience.is_current desc, experience.position asc, experience.start_date desc nulls last, experience.id
    )::integer as display_order
  from public.worker_experiences experience
  join public.talent_hub_profiles profile on profile.worker_id = experience.worker_id
  where profile.visibility = 'public'
    and profile.status = 'approved'
) ranked
where ranked.display_order <= 3;

revoke all on public.talent_hub_directory_profiles, public.talent_hub_directory_services,
  public.talent_hub_directory_experiences from public, anon, authenticated;
grant select on public.talent_hub_directory_profiles, public.talent_hub_directory_services,
  public.talent_hub_directory_experiences to anon, authenticated;

-- Favourites by public_id -------------------------------------------------

create or replace function public.talent_hub_favourite_public_ids()
returns setof uuid
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select profile.public_id
  from public.worker_favourites favourite
  join public.talent_hub_profiles profile on profile.worker_id = favourite.worker_id
  where favourite.user_id = auth.uid();
$$;

create or replace function public.talent_hub_set_favourite(p_public_id uuid, p_saved boolean)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := auth.uid();
  v_worker uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select profile.worker_id into v_worker
  from public.talent_hub_profiles profile
  where profile.public_id = p_public_id;

  if v_worker is null then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;

  if p_saved then
    if v_worker = v_user or not exists (
      select 1 from public.talent_hub_profiles profile
      where profile.worker_id = v_worker and profile.visibility = 'public' and profile.status = 'approved'
    ) then
      raise exception 'This profile cannot be saved' using errcode = '22023';
    end if;

    insert into public.worker_favourites (user_id, worker_id)
    select v_user, v_worker
    where not exists (
      select 1 from public.worker_favourites favourite
      where favourite.user_id = v_user and favourite.worker_id = v_worker
    );
  else
    delete from public.worker_favourites favourite
    where favourite.user_id = v_user and favourite.worker_id = v_worker;
  end if;

  return p_saved;
end;
$$;

revoke all on function public.talent_hub_favourite_public_ids() from public, anon, authenticated;
grant execute on function public.talent_hub_favourite_public_ids() to authenticated;
revoke all on function public.talent_hub_set_favourite(uuid, boolean) from public, anon, authenticated;
grant execute on function public.talent_hub_set_favourite(uuid, boolean) to authenticated;

select pg_notify('pgrst', 'reload schema');

commit;

-- Spot check after deploy (run as a developer, not in the migration):
--   select public.redact_contact_details('Email a.b@x.com.au or call 0412 345 678 / (08) 9123 4567 / 1300 123 456');
--   -- expected: Email [email hidden] or call [phone hidden] / [phone hidden] / [phone hidden]
--   select public.redact_contact_details('$120,000 - $150,000, FY2025-2026, 8/6 roster');
--   -- expected: unchanged
