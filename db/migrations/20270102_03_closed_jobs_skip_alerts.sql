-- Additive; run with 20270102_02 (it uses public.redact_contact_details).
-- Never queue or send job alerts for jobs that are no longer live.
-- A job is live while status = 'open' and close_date is today or later in Australia/Perth,
-- so it stays open through its closing date. Matches lib/jobAvailability.mjs.
--
-- Same signatures, security and access checks as 20261120_01. New: the job filter, redacted
-- description previews, and a qualified app_admins.user_id (the 20261120_01 version raises
-- "column reference user_id is ambiguous" when called).
-- Rows already queued for a closed job stay 'queued' but are no longer returned for sending.

begin;

create or replace function public.get_job_notifications_queue(p_limit integer default 50)
returns table (
  log_id bigint,
  job_id uuid,
  user_id uuid,
  recipient_email text,
  job_title text,
  job_location text,
  listing_type text,
  description_preview text,
  category_name text,
  job_created_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private, extensions
as $$
declare
  v_dispatch_secret text := coalesce(
    nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-job-notification-secret',
    ''
  );
begin
  -- Qualify app_admins.user_id: the output column user_id would otherwise make it ambiguous.
  if not exists (
    select 1 from public.app_admins admin where admin.user_id = auth.uid()
  ) and not exists (
    select 1
    from private.job_notification_dispatch_secrets s
    where s.secret_name = 'job_notifications'
      and s.secret_hash = encode(extensions.digest(v_dispatch_secret, 'sha256'), 'hex')
  ) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  return query
    select q.log_id, q.job_id, q.user_id, q.recipient_email, q.job_title,
      q.job_location, q.listing_type,
      public.redact_contact_details(q.description_preview),
      q.category_name, q.job_created_at
    from public.v_job_notifications_queue q
    join public.jobs j on j.id = q.job_id
    where j.status = 'open'
      and j.close_date >= (now() at time zone 'Australia/Perth')::date
    order by q.job_created_at asc
    limit coalesce(p_limit, 50);
end;
$$;

create or replace function public.queue_job_notifications(p_job_id uuid)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_count integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.app_admins where user_id = auth.uid()
  ) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  with job_info as (
    select j.id as job_id, j.category_id, j.listing_type
    from public.jobs j
    where j.id = p_job_id
      and j.status = 'open'
      and j.close_date >= (now() at time zone 'Australia/Perth')::date
  ), inserted as (
    insert into public.job_notification_log (job_id, user_id, category_id, delivery_status)
    select ji.job_id, subs.user_id, ji.category_id, 'queued'
    from job_info ji
    join public.job_category_subscriptions subs on subs.category_id = ji.category_id
    left join public.job_notification_log existing
      on existing.job_id = ji.job_id and existing.user_id = subs.user_id
    where ji.listing_type in ('Public', 'Both')
      and subs.paused = false
      and existing.id is null
    returning 1
  )
  select count(*)::integer into v_count from inserted;

  return v_count;
end;
$$;

revoke all on function public.get_job_notifications_queue(integer) from public, anon, authenticated;
grant execute on function public.get_job_notifications_queue(integer) to anon, authenticated;

revoke all on function public.queue_job_notifications(uuid) from public, anon, authenticated;
grant execute on function public.queue_job_notifications(uuid) to authenticated;

select pg_notify('pgrst', 'reload schema');

commit;
