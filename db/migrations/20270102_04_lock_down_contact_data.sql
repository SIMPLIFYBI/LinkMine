-- Step 2 of 2 (restrictive). Run only after the app deploy that reads
-- the talent_hub_directory_* views and jobs.public_description; older app code breaks without them.
--
-- email_logs: RLS on, no policies, no anon/authenticated privileges. Only server routes using
--   the service role (lib/emails/trackEmail.js) can read or write it.
-- worker_experiences, worker_availability: RLS on. Signed-in workers manage only their own rows;
--   application admins keep the admin policy used to edit Talent Hub profiles. anon has no
--   access; logged-out visitors read the talent_hub_directory_* views instead.
-- talent_hub_public_profiles / _profile_services: dropped, because they exposed worker user IDs.
-- jobs: anon loses table-wide access and may select only the columns public pages need.
--   description, contact_name, contact_email, email_log, recipient_ids, budget and created_by
--   are no longer readable with the anon key. Signed-in access is unchanged.
-- v_job_notifications_queue: re-assert the 20261120_01 revoke; it holds recipient emails.

begin;

-- email_logs --------------------------------------------------------------

alter table public.email_logs enable row level security;

-- Drop any policy left on the table so only the service role (which bypasses RLS) can use it.
do $$
declare
  existing_policy record;
begin
  for existing_policy in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'email_logs'
  loop
    execute format('drop policy if exists %I on public.email_logs', existing_policy.policyname);
  end loop;
end;
$$;

revoke all on table public.email_logs from public, anon, authenticated;
grant all on table public.email_logs to service_role;

-- worker_experiences ------------------------------------------------------

alter table public.worker_experiences enable row level security;

-- Keep only the owner and admin policies. Anything else (for example a legacy public read
-- policy) would start granting access as soon as RLS is on.
do $$
declare
  existing_policy record;
begin
  for existing_policy in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'worker_experiences'
      and policyname not in (
        'worker_experiences_admin_manage',
        'worker_experiences_select_talent_owner',
        'worker_experiences_insert_talent_owner',
        'worker_experiences_update_talent_owner',
        'worker_experiences_delete_talent_owner'
      )
  loop
    execute format('drop policy if exists %I on public.worker_experiences', existing_policy.policyname);
  end loop;
end;
$$;

drop policy if exists worker_experiences_admin_manage on public.worker_experiences;
create policy worker_experiences_admin_manage on public.worker_experiences
  for all to authenticated
  using (exists (select 1 from public.app_admins admin where admin.user_id = auth.uid()))
  with check (exists (select 1 from public.app_admins admin where admin.user_id = auth.uid()));

drop policy if exists worker_experiences_select_talent_owner on public.worker_experiences;
create policy worker_experiences_select_talent_owner on public.worker_experiences
  for select to authenticated using (auth.uid() = worker_id);

drop policy if exists worker_experiences_insert_talent_owner on public.worker_experiences;
create policy worker_experiences_insert_talent_owner on public.worker_experiences
  for insert to authenticated with check (auth.uid() = worker_id);

drop policy if exists worker_experiences_update_talent_owner on public.worker_experiences;
create policy worker_experiences_update_talent_owner on public.worker_experiences
  for update to authenticated using (auth.uid() = worker_id)
  with check (auth.uid() = worker_id);

drop policy if exists worker_experiences_delete_talent_owner on public.worker_experiences;
create policy worker_experiences_delete_talent_owner on public.worker_experiences
  for delete to authenticated using (auth.uid() = worker_id);

revoke all on table public.worker_experiences from public, anon, authenticated;
grant select, insert, update, delete on table public.worker_experiences to authenticated;
grant all on table public.worker_experiences to service_role;

revoke all on sequence public.worker_experiences_id_seq from public, anon, authenticated;
grant usage on sequence public.worker_experiences_id_seq to authenticated;

-- worker_availability ----------------------------------------------------
-- The public directory now reads availability (by month) from talent_hub_directory_profiles.

alter table public.worker_availability enable row level security;

do $$
declare
  existing_policy record;
begin
  for existing_policy in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'worker_availability'
      and policyname not in (
        'worker_availability_admin_manage',
        'worker_availability_select_talent_owner',
        'worker_availability_insert_talent_owner',
        'worker_availability_update_talent_owner',
        'worker_availability_delete_talent_owner'
      )
  loop
    execute format('drop policy if exists %I on public.worker_availability', existing_policy.policyname);
  end loop;
end;
$$;

drop policy if exists worker_availability_admin_manage on public.worker_availability;
create policy worker_availability_admin_manage on public.worker_availability
  for all to authenticated
  using (exists (select 1 from public.app_admins admin where admin.user_id = auth.uid()))
  with check (exists (select 1 from public.app_admins admin where admin.user_id = auth.uid()));

drop policy if exists worker_availability_select_talent_owner on public.worker_availability;
create policy worker_availability_select_talent_owner on public.worker_availability
  for select to authenticated using (auth.uid() = worker_id);

drop policy if exists worker_availability_insert_talent_owner on public.worker_availability;
create policy worker_availability_insert_talent_owner on public.worker_availability
  for insert to authenticated with check (auth.uid() = worker_id);

drop policy if exists worker_availability_update_talent_owner on public.worker_availability;
create policy worker_availability_update_talent_owner on public.worker_availability
  for update to authenticated using (auth.uid() = worker_id)
  with check (auth.uid() = worker_id);

drop policy if exists worker_availability_delete_talent_owner on public.worker_availability;
create policy worker_availability_delete_talent_owner on public.worker_availability
  for delete to authenticated using (auth.uid() = worker_id);

revoke all on table public.worker_availability from public, anon, authenticated;
grant select, insert, update, delete on table public.worker_availability to authenticated;
grant all on table public.worker_availability to service_role;

-- Retire the public views keyed by worker_id ------------------------------
-- They exposed each worker's user ID. The app now reads talent_hub_directory_* instead.
-- No cascade: if anything else still depends on these views, this fails and rolls back.

-- talent_hub_public_experiences came from an early draft of 20270102_02 that was applied to
-- production. It exposes worker IDs, employer names and month-level dates, and it depends on
-- talent_hub_public_profiles, so it goes first.
drop view if exists public.talent_hub_public_experiences;
drop view if exists public.talent_hub_public_profile_services;
drop view if exists public.talent_hub_public_profiles;

-- jobs ----------------------------------------------------------------------

revoke all on table public.jobs from anon;
grant select (
  id,
  created_at,
  title,
  company,
  location,
  country_code,
  global_region,
  close_date,
  public_description,
  service_id,
  category_id,
  listing_type,
  status,
  preferred_payment_type,
  urgency
) on table public.jobs to anon;

-- Job notification queue --------------------------------------------------

revoke all on public.v_job_notifications_queue from public, anon, authenticated;

select pg_notify('pgrst', 'reload schema');

commit;
