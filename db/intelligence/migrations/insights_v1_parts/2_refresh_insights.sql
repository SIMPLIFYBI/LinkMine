set local statement_timeout = '300s';

create or replace function published.refresh_insights() returns int
language plpgsql as $$
declare
  baseline timestamptz;
  card_count int;
begin
  -- On the first run every card would look new, so the first batch is dated to the data it came from.
  if not exists (select 1 from published.insight) then
    select refreshed_at into baseline from published.build_info where object_name = 'series';
  end if;

  drop table if exists pg_temp.ins_canon, pg_temp.ins_pts, pg_temp.ins_ycg, pg_temp.ins_lasty, pg_temp.ins_r,
                       pg_temp.insight_candidate;

  -- Intermediate results are staged as analysed, indexed temp tables. As CTEs the self-joins further down
  -- have no statistics, and the planner picks a plan that runs for minutes instead of seconds.
  create temp table ins_canon as
  with f as (
    select f.*,
      case when f.sector = 'mining' and substring(f.basis from 'stage=([a-z/]+)') in ('smelter', 'refinery')
           then substring(f.basis from 'stage=([a-z/]+)') else 'main' end as grp
    from published.series_facet f
    where f.share_ok and not f.is_group and f.year_to >= 2022 and f.countries >= 8
      and ((f.sector = 'mining' and f.measure = 'production' and f.commodity_code not in ('NAT_GAS', 'CRUDE_OIL'))
        or (f.sector = 'petroleum' and f.measure = 'production' and f.commodity_code in ('57', '26'))
        or (f.sector = 'power' and f.measure = 'net_generation'
            and f.commodity_code in ('SOLAR', 'WIND', 'HYDRO', 'NUCLEAR', 'GEOTHERMAL', 'BIOMASS')))
  )
  -- One series per commodity (and per smelter or refinery stage): the one that covers the most countries.
    select x.*, s.factor,
      case
        when x.sector = 'petroleum' then case x.commodity_code when '57' then 'crude oil production' else 'natural gas production' end
        when x.sector = 'power' then case x.commodity_code
          when 'SOLAR' then 'solar power' when 'WIND' then 'wind power' when 'HYDRO' then 'hydropower'
          when 'NUCLEAR' then 'nuclear power' when 'GEOTHERMAL' then 'geothermal power' else 'biomass power' end
        when x.commodity_code = 'IRON_STEEL' then case x.grp when 'smelter' then 'pig iron production' else 'steel production' end
        when x.commodity_code = 'COAL_ALL' then 'coal production'
        when x.commodity_code = 'U3O8' then 'uranium mining'
        when x.commodity_code = 'TI_MIN_CONC' then 'titanium mineral mining'
        when x.commodity_code = 'AMMONIA' then 'ammonia production'
        when x.grp = 'smelter' then x.nm || ' smelting'
        when x.grp = 'refinery' then 'refined ' || x.nm || ' production'
        when x.basis ~ 'stage=mine' or x.basis ilike 'mine production%' then x.nm || ' mining'
        else x.nm || ' production' end as topic,
      case
        when x.commodity_code in ('CU', 'LI', 'NI', 'CO', 'AU', 'AG', 'FE', 'AL', 'ALUMINUM', 'GRAPHITE', 'MN', 'PGM', 'U3O8',
                                  'ZN', 'SN', 'W', 'COAL_ALL', '57', '26', 'SOLAR', 'WIND', 'NUCLEAR', 'HYDRO', 'IRON_STEEL',
                                  'POTASH', 'PHOSPHATE_ROCK', 'DIAMOND', 'SB', 'GE', 'TA') then 20
        when x.commodity_code in ('PEAT', 'PUMICE', 'DIATOMITE', 'PERLITE', 'VERMICULITE', 'ZEOLITES', 'CLAYS', 'FELDSPAR',
                                  'FELDSPAR_NEPH', 'KYANITE', 'WOLLASTONITE', 'TALC', 'LIME', 'GYPSUM', 'SALT',
                                  'SAND_GRAVEL_IND', 'BARITE', 'BR') then -15
        else 0 end as boost
    from (
      select f.*, lower(regexp_replace(f.commodity_name, '\s*\([^)]*\)', '', 'g')) as nm,
        row_number() over (partition by f.sector, f.measure, f.commodity_code, f.grp
                           order by f.countries desc, f.year_to desc, f.series_key) rn
      from f
    ) x
    cross join published.qty_scale(x.unit) s
    where x.rn = 1;

  create temp table ins_pts as
    select c.series_key, s.iso_alpha3 iso, published.short_country(s.country_name) cname, u.y, u.v::numeric v,
      max(u.v::numeric) over w prev_max,
      count(*) over w n_prior,
      min(u.y) over (partition by c.series_key, s.iso_alpha3) first_y,
      lag(u.y) over o prev_y,
      lag(u.v::numeric) over o prev_v
    from ins_canon c
    join published.series s using (series_key)
    cross join lateral unnest(s.years, s.vals) u(y, v)
    where u.v > 0
    window w as (partition by c.series_key, s.iso_alpha3 order by u.y rows between unbounded preceding and 1 preceding),
           o as (partition by c.series_key, s.iso_alpha3 order by u.y);

  -- A year counts only if at least 8 countries report and no more than a fifth of last year's reporters are missing.
  create temp table ins_ycg as
  with yc as (select series_key, y, count(*) n, sum(v) tot from ins_pts group by 1, 2)
    select a.*, a.n >= 8 and a.n >= 0.8 * coalesce(b.n, 0) ok
    from yc a left join yc b on b.series_key = a.series_key and b.y = a.y - 1;

  create temp table ins_lasty as
    select series_key, max(y) l from ins_ycg where ok group by 1 having max(y) >= 2022;

  create temp table ins_r as
    select p.*, g.n, g.tot, g.ok, l.l, rank() over (partition by p.series_key, p.y order by p.v desc) rk
    from ins_pts p join ins_ycg g using (series_key, y) join ins_lasty l using (series_key)
    where p.y between l.l - 15 and l.l;

  create index on ins_r (series_key, y, iso);
  create index on ins_ycg (series_key, y);
  analyze ins_canon;
  analyze ins_ycg;
  analyze ins_lasty;
  analyze ins_r;

  create temp table insight_candidate as
  with lead as (select series_key, y, iso, cname, v from ins_r where rk = 1),
  chg as (
    select a.series_key, a.y, a.iso, b.iso old_iso, g.ok
    from lead a
    join lead b on b.series_key = a.series_key and b.y = a.y - 1
    join ins_ycg g on g.series_key = a.series_key and g.y = a.y
    where a.iso <> b.iso
  ),
  -- The current leader, and the year it last took the lead. Both countries must report in both years.
  takeover as (
    select t.* from (
      select distinct on (c.series_key) c.*, l.l
      from chg c
      join ins_lasty l using (series_key)
      join lead cur on cur.series_key = c.series_key and cur.y = l.l and cur.iso = c.iso
      where not exists (select 1 from chg z where z.series_key = c.series_key and z.y > c.y and z.y <= l.l)
      order by c.series_key, c.y desc
    ) t
    join ins_r a0 on a0.series_key = t.series_key and a0.y = t.y - 1 and a0.iso = t.iso
    join ins_r b1 on b1.series_key = t.series_key and b1.y = t.y and b1.iso = t.old_iso
    where t.ok
  ),
  cards as (
    -- Takeover: who leads now, and since when.
    select 'takeover' detector, t.series_key, t.iso subject_iso, t.l data_year,
      md5('takeover|' || t.series_key || '|' || t.iso || '|' || t.y) id,
      case when t.y = t.l
        then published.cap(published.in_sentence(a.cname)) || ' overtakes ' || published.in_sentence(b.cname) || ' to lead ' || c.topic
        else published.cap(published.in_sentence(a.cname)) || ' has led ' || c.topic || ' since ' || t.y || ', when it overtook ' || published.in_sentence(b.cname)
      end headline,
      published.cap(published.in_sentence(a.cname)) || ': ' || published.fmt_qty(a.v, c.unit) || ' in ' || t.l || ', '
        || published.fmt_pct(a.v / a.tot) || ' of the reported total. ' || published.cap(published.in_sentence(b.cname)) || ': '
        || published.fmt_qty(b.v, c.unit) || '.' dek,
      published.insight_lines(t.series_key, array[t.iso, t.old_iso], t.l, c.factor) chart,
      array[t.iso, t.old_iso] isos,
      70 + case when t.y = t.l then 20 else -1.5 * (t.l - t.y) end + c.boost score
    from takeover t
    join ins_canon c using (series_key)
    join ins_r a on a.series_key = t.series_key and a.y = t.l and a.iso = t.iso
    join ins_r b on b.series_key = t.series_key and b.y = t.l and b.iso = t.old_iso

    union all
    -- Record: a top-ten country's highest output on record, up at least 2% on the year before.
    select 'record', x.series_key, x.iso, x.y,
      md5('record|' || x.series_key || '|' || x.iso || '|' || x.y),
      published.cap(published.in_sentence(x.cname)) || ' sets a ' || c.topic || ' record: ' || published.fmt_qty(x.v, c.unit) || ' in ' || x.y,
      'Up ' || round(100 * (x.v / x.prev_v - 1)) || '% on ' || (x.y - 1) || ', and the highest since its figures begin in ' || x.first_y
        || '. Ranked ' || x.rk || ' of ' || x.n || ' reporting countries, with ' || published.fmt_pct(x.v / x.tot) || ' of the total.',
      published.insight_lines(x.series_key, array[x.iso], x.y, c.factor),
      array[x.iso],
      45 + least(100 * (x.v / x.prev_v - 1), 100) / 4 + (11 - x.rk) * 1.5 + c.boost
    from (
      select r.*, row_number() over (partition by series_key order by rk) pick
      from ins_r r
      where y = l and rk <= 10 and v / tot >= 0.03 and n_prior >= 10 and v > prev_max and prev_y = y - 1 and v >= 1.02 * prev_v
    ) x
    join ins_canon c using (series_key)
    where x.pick <= 3

    union all
    -- Overtake: a country moves up into a top-five place by passing another that was ahead a year ago.
    select 'overtake', o.series_key, o.iso, o.y,
      md5('overtake|' || o.series_key || '|' || o.iso || '|' || o.b_iso || '|' || o.y),
      published.cap(published.in_sentence(o.cname)) || ' overtakes ' || published.in_sentence(o.b_name) || ' for number ' || o.rk || ' in ' || c.topic,
      published.cap(published.in_sentence(o.cname)) || ': ' || published.fmt_qty(o.v, c.unit) || ' in ' || o.y || ', against '
        || published.fmt_qty(o.b_v, c.unit) || ' for ' || published.in_sentence(o.b_name) || '. A year earlier '
        || published.in_sentence(o.b_name) || ' was ahead, ' || published.fmt_qty(o.b_prev, c.unit) || ' to ' || published.fmt_qty(o.prev_v, c.unit) || '.',
      published.insight_lines(o.series_key, array[o.iso, o.b_iso], o.y, c.factor),
      array[o.iso, o.b_iso],
      50 + (6 - o.rk) * 3 + c.boost
    from (
      select distinct on (a.series_key, a.iso) a.series_key, a.y, a.iso, a.cname, a.rk, a.v, a.prev_v,
             b.iso b_iso, b.cname b_name, b.v b_v, b.prev_v b_prev
      from ins_r a
      join ins_r b on b.series_key = a.series_key and b.y = a.y and b.rk > a.rk and b.rk <= 6
      where a.y = a.l and a.rk between 2 and 5 and a.prev_y = a.y - 1 and b.prev_y = b.y - 1 and a.prev_v < b.prev_v
      order by a.series_key, a.iso, b.rk
    ) o
    join ins_canon c using (series_key)

    union all
    -- Concentration: the top three hold at least 60% of the reported total. One card per series, updated in place.
    select 'concentration', k.series_key, k.isos[1], k.y,
      md5('concentration|' || k.series_key),
      case when k.top1 >= 0.5
        then published.cap(published.in_sentence(k.names[1])) || ' accounts for ' || published.fmt_pct(k.top1) || ' of ' || c.topic
        else 'Three countries account for ' || published.fmt_pct(k.top3) || ' of ' || c.topic
      end,
      published.cap(published.in_sentence(k.names[1])) || ' ' || published.fmt_pct(k.shares[1]) || ', '
        || published.in_sentence(k.names[2]) || ' ' || published.fmt_pct(k.shares[2]) || ', '
        || published.in_sentence(k.names[3]) || ' ' || published.fmt_pct(k.shares[3])
        || ', of the ' || k.n || ' countries reporting in ' || k.y || '.',
      jsonb_build_object('type', 'shares', 'year', k.y, 'items', k.items, 'rest', round(100 * (1 - k.top5), 1)),
      k.isos[1:3],
      40 + least(100 * (k.top3 - 0.6), 35) + c.boost
    from (
      select series_key, max(l) y, max(n) n,
        sum(v) filter (where rk <= 3) / max(tot) top3,
        sum(v) filter (where rk <= 5) / max(tot) top5,
        max(v / tot) filter (where rk = 1) top1,
        array_agg(iso order by rk, iso) isos,
        array_agg(cname order by rk, iso) names,
        array_agg(v / tot order by rk, iso) shares,
        jsonb_agg(jsonb_build_object('iso', iso, 'name', cname, 'pct', round(100 * v / tot, 1)) order by rk, iso)
          filter (where rk <= 5) items
      from ins_r where y = l and rk <= 5
      group by series_key
    ) k
    join ins_canon c using (series_key)
    where k.top3 >= 0.6
  )
  select cards.*, c.sector, c.commodity_code, c.topic, c.source_code,
    c.source_code = 'E1' and cards.data_year = l.l as is_estimate,
    '/intelligence/data?k=' || cards.series_key || '&p=' || array_to_string(cards.isos, ',') || '&h=' || cards.isos[1] as explore_href,
    jsonb_set(cards.chart, '{unit}', to_jsonb((select label from published.qty_scale(c.unit)))) as chart_full
  from cards join ins_canon c using (series_key) join ins_lasty l using (series_key)
  where cards.chart is not null;

  insert into published.insight as i (id, detector, series_key, sector, commodity_code, topic, subject_iso, data_year, headline, dek,
                                      chart, explore_href, source_code, is_estimate, score, first_seen_at, last_seen_at)
  select id, detector, series_key, sector, commodity_code, topic, subject_iso, data_year, headline, dek,
         chart_full, explore_href, source_code, is_estimate, round(score, 1), coalesce(baseline, now()), now()
  from insight_candidate
  on conflict (id) do update set
    series_key = excluded.series_key, sector = excluded.sector, commodity_code = excluded.commodity_code,
    topic = excluded.topic, subject_iso = excluded.subject_iso, data_year = excluded.data_year,
    headline = excluded.headline, dek = excluded.dek, chart = excluded.chart, explore_href = excluded.explore_href,
    source_code = excluded.source_code, is_estimate = excluded.is_estimate, score = excluded.score,
    last_seen_at = now(), retired_at = null;

  update published.insight set retired_at = now()
  where retired_at is null and id not in (select id from insight_candidate);

  select count(*) into card_count from insight_candidate;
  drop table insight_candidate, ins_r, ins_lasty, ins_ycg, ins_pts, ins_canon;

  insert into published.build_info (object_name, refreshed_at) values ('insight', now())
  on conflict (object_name) do update set refreshed_at = excluded.refreshed_at;
  return card_count;
end;
$$;

revoke execute on function published.refresh_insights() from public, anon, authenticated;

