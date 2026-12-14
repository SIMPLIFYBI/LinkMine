set local statement_timeout = '300s';

-- Same as before, with the insight run at the end.
create or replace function published.refresh_all() returns void
language plpgsql as $$
begin
  refresh materialized view published.source;
  refresh materialized view concurrently published.reserves_to_production;
  refresh materialized view concurrently published.energy_self_sufficiency;
  refresh materialized view concurrently published.series;
  refresh materialized view concurrently published.series_facet;
  refresh materialized view concurrently published.population;

  insert into published.build_info (object_name, refreshed_at)
  values ('source', now()), ('reserves_to_production', now()), ('energy_self_sufficiency', now()),
         ('series', now()), ('series_facet', now()), ('population', now())
  on conflict (object_name) do update set refreshed_at = excluded.refreshed_at;

  perform published.refresh_insights();
end;
$$;

revoke execute on function published.refresh_all() from public, anon, authenticated;

select published.refresh_insights();
