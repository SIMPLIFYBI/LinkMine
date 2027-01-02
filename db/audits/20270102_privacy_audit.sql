-- Read-only privacy audit. Run in the Supabase SQL editor before and after the 20270102_02-04
-- migrations. It changes nothing.

-- 1. RLS status of tables that hold personal or contact data.
select c.relname as table_name, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
  and c.relname in ('email_logs', 'worker_experiences', 'worker_availability', 'worker_service_interests',
                    'talent_hub_profiles', 'workers', 'jobs', 'job_notification_log', 'job_category_subscriptions')
order by 1;

-- 2. Every public table with RLS off that anon or authenticated can touch.
select c.relname as table_name, g.grantee, string_agg(g.privilege_type, ', ' order by g.privilege_type) as privileges
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
join information_schema.role_table_grants g on g.table_schema = n.nspname and g.table_name = c.relname
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
  and g.grantee in ('anon', 'authenticated')
group by 1, 2
order by 1, 2;

-- 3. Policies on the tables in scope.
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in ('email_logs', 'worker_experiences', 'jobs')
order by 1, 2;

-- 4. Views anon can read that run as their owner (and so bypass RLS), with any email-like column.
select v.relname as view_name,
  coalesce((select option_value from pg_options_to_table(v.reloptions) where option_name = 'security_invoker'), 'false') as security_invoker,
  has_table_privilege('anon', v.oid, 'select') as anon_can_select,
  has_table_privilege('authenticated', v.oid, 'select') as authenticated_can_select,
  (select string_agg(a.attname, ', ') from pg_attribute a
     where a.attrelid = v.oid and a.attnum > 0 and not a.attisdropped
       and (a.attname ilike '%email%' or a.attname ilike '%phone%' or a.attname ilike '%contact%')) as contact_columns
from pg_class v
join pg_namespace n on n.oid = v.relnamespace
where n.nspname = 'public' and v.relkind in ('v', 'm')
  and (has_table_privilege('anon', v.oid, 'select') or has_table_privilege('authenticated', v.oid, 'select')
       or v.relname = 'v_job_notifications_queue' or v.relname like 'talent_hub_public_%')
order by contact_columns nulls last, v.relname;

-- 5. Definitions of the views named in the review.
select viewname, definition from pg_views
where schemaname = 'public' and (viewname = 'v_job_notifications_queue' or viewname like 'talent_hub_public_%');

-- 6. Which jobs columns anon can read (after 20270102_03 this should exclude contact fields).
select column_name, has_column_privilege('anon', 'public.jobs', column_name, 'select') as anon_select
from information_schema.columns
where table_schema = 'public' and table_name = 'jobs'
order by anon_select desc, column_name;
