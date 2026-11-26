-- Run in the Intelligence project's SQL editor. Save the inventory cell as JSON.
-- This query reads PostgreSQL metadata only and does not change the database.
with relations as (
  select c.oid, n.nspname as schema_name, c.relname as name, c.relkind
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p', 'v', 'm', 'f')
    and n.nspname !~ '^pg_'
    and n.nspname not in (
      'information_schema', 'auth', 'storage', 'realtime', 'extensions',
      'pgbouncer', 'supabase_functions', 'supabase_migrations', 'vault', 'graphql',
      'graphql_public', 'net', 'cron'
    )
),
nodes as (
  select r.oid, r.schema_name, r.name, jsonb_build_object(
    'schema', r.schema_name,
    'name', r.name,
    'kind', case r.relkind
      when 'r' then 'table'
      when 'p' then 'partitioned_table'
      when 'v' then 'view'
      when 'm' then 'materialized_view'
      when 'f' then 'foreign_table'
    end,
    'columns', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', a.attname,
        'type', pg_catalog.format_type(a.atttypid, a.atttypmod),
        'nullable', not a.attnotnull
      ) order by a.attnum)
      from pg_catalog.pg_attribute a
      where a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped
    ), '[]'::jsonb),
    'primary_key', coalesce((
      select jsonb_agg(a.attname order by k.position)
      from pg_catalog.pg_constraint p
      cross join lateral unnest(p.conkey) with ordinality k(attnum, position)
      join pg_catalog.pg_attribute a on a.attrelid = r.oid and a.attnum = k.attnum
      where p.conrelid = r.oid and p.contype = 'p'
    ), '[]'::jsonb)
  ) as node
  from relations r
),
foreign_keys as (
  select child.schema_name as child_schema, child.name as child_table,
    parent.schema_name as parent_schema, parent.name as parent_table, f.conname as constraint_name,
    jsonb_agg(jsonb_build_object('from', ca.attname, 'to', pa.attname) order by k.position) as columns
  from pg_catalog.pg_constraint f
  join relations child on child.oid = f.conrelid
  join relations parent on parent.oid = f.confrelid
  cross join lateral unnest(f.conkey, f.confkey) with ordinality k(child_attnum, parent_attnum, position)
  join pg_catalog.pg_attribute ca on ca.attrelid = child.oid and ca.attnum = k.child_attnum
  join pg_catalog.pg_attribute pa on pa.attrelid = parent.oid and pa.attnum = k.parent_attnum
  where f.contype = 'f'
  group by child.schema_name, child.name, parent.schema_name, parent.name, f.conname
),
view_dependencies as (
  select distinct downstream.schema_name as view_schema, downstream.name as view_name,
    upstream.schema_name as input_schema, upstream.name as input_name
  from pg_catalog.pg_rewrite rule
  join relations downstream on downstream.oid = rule.ev_class and downstream.relkind in ('v', 'm')
  join pg_catalog.pg_depend dep on dep.classid = 'pg_catalog.pg_rewrite'::regclass
    and dep.objid = rule.oid and dep.refclassid = 'pg_catalog.pg_class'::regclass
  join relations upstream on upstream.oid = dep.refobjid and upstream.oid <> downstream.oid
  where rule.rulename = '_RETURN'
)
select jsonb_build_object(
  'relations', coalesce((select jsonb_agg(node order by schema_name, name) from nodes), '[]'::jsonb),
  'foreign_keys', coalesce((select jsonb_agg(to_jsonb(f) order by child_schema, child_table, constraint_name)
    from foreign_keys f), '[]'::jsonb),
  'view_dependencies', coalesce((select jsonb_agg(to_jsonb(d) order by view_schema, view_name, input_schema, input_name)
    from view_dependencies d), '[]'::jsonb)
) as inventory;
