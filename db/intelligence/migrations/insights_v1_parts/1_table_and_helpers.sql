-- Applied to Supabase project wfelikvlymtvkmljkvri as migration published_insights_v1.
-- Do not run against the LinkMine app project.
--
-- Insight engine, phase 1. Detectors read the published series and write story cards to published.insight.
-- published.refresh_insights() runs at the end of published.refresh_all(), so a data refresh also refreshes the cards.
-- A card's id is stable (detector, series, subject, year), so first_seen_at marks when a story first appeared: that is "new".
-- Cards that stop qualifying are retired, not deleted. hidden and pinned are the editor's only controls.

set local statement_timeout = '300s';

create table if not exists published.insight (
  id             text primary key,
  detector       text not null check (detector in ('takeover', 'record', 'overtake', 'concentration')),
  series_key     text not null,
  sector         text not null,
  commodity_code text not null,
  topic          text not null,
  subject_iso    text,
  data_year      int  not null,
  headline       text not null,
  dek            text not null,
  chart          jsonb not null,
  explore_href   text not null,
  source_code    text not null,
  is_estimate    boolean not null default false,
  score          numeric not null,
  first_seen_at  timestamptz not null default now(),
  last_seen_at   timestamptz not null default now(),
  retired_at     timestamptz,
  pinned         boolean not null default false,
  hidden         boolean not null default false
);

create index if not exists insight_first_seen_idx on published.insight (first_seen_at desc) where retired_at is null and not hidden;
create index if not exists insight_score_idx on published.insight (score desc) where retired_at is null and not hidden;

comment on table published.insight is
  'Story cards generated from published.series by published.refresh_insights(). first_seen_at is when a card first appeared (the "new" signal). Set hidden to suppress a card, pinned to lead with it. Retired cards no longer qualify and are not served.';

alter table published.insight enable row level security;
drop policy if exists p_read_insight on published.insight;
create policy p_read_insight on published.insight for select to anon, authenticated
  using (retired_at is null and not hidden);
grant select on published.insight to anon, authenticated;

-- Display names for World Bank style names that read badly in a sentence.
create or replace function published.short_country(n text) returns text
language sql immutable as $$
  select case n
    when 'Congo, Dem. Rep.' then 'DR Congo'
    when 'Congo, Rep.' then 'Republic of the Congo'
    when 'Korea, Rep.' then 'South Korea'
    when 'Korea, Dem. People''s Rep.' then 'North Korea'
    when 'Iran, Islamic Rep.' then 'Iran'
    when 'Russian Federation' then 'Russia'
    when 'Viet Nam' then 'Vietnam'
    when 'Lao PDR' then 'Laos'
    when 'Egypt, Arab Rep.' then 'Egypt'
    when 'Venezuela, RB' then 'Venezuela'
    when 'Yemen, Rep.' then 'Yemen'
    when 'Syrian Arab Republic' then 'Syria'
    when 'Kyrgyz Republic' then 'Kyrgyzstan'
    when 'Slovak Republic' then 'Slovakia'
    when 'Brunei Darussalam' then 'Brunei'
    when 'Cote d''Ivoire' then 'Côte d''Ivoire'
    when 'Bahamas, The' then 'Bahamas'
    when 'Gambia, The' then 'Gambia'
    when 'Hong Kong SAR, China' then 'Hong Kong'
    when 'Macao SAR, China' then 'Macao'
    when 'Micronesia, Fed. Sts.' then 'Micronesia'
    when 'Somalia, Fed. Rep.' then 'Somalia'
    else n end
$$;

-- The name as it reads mid-sentence ("the United States").
create or replace function published.in_sentence(n text) returns text
language sql immutable as $$
  select case when n in ('United States', 'United Kingdom', 'Netherlands', 'Philippines', 'United Arab Emirates', 'DR Congo',
                         'Republic of the Congo', 'Dominican Republic', 'Central African Republic', 'Bahamas', 'Gambia')
              then 'the ' || n else n end
$$;

create or replace function published.cap(s text) returns text
language sql immutable as $$ select upper(left(s, 1)) || substr(s, 2) $$;

-- Factor to a display base unit, and that unit's label.
create or replace function published.qty_scale(unit text, out factor numeric, out label text)
language sql immutable as $$
  select
    case
      when unit in ('thousand metric tons', '1000 metric tons', 'thousand metric dry tons', 'thousands of carats') then 1000
      when unit in ('million metric tons', 'million carats', 'million cubic meters', 'million cubic metres') then 1000000
      when unit in ('kilograms', 'kilograms (metal content)') then 0.001
      when unit = 'thousand barrels per day' then 1000
      else 1 end,
    case
      when unit ~* '^(tonnes|metric tons|thousand metric|1000 metric|million metric|kilograms)' then 'tonnes'
      when unit ~* 'carats' then 'carats'
      when unit ~* '^million cubic' then 'cubic metres'
      when unit = 'thousand barrels per day' then 'barrels a day'
      when unit = 'billion cubic meters' then 'billion cubic metres'
      when unit = 'billion kilowatthours' then 'TWh'
      else unit end
$$;

create or replace function published.fmt_num(x numeric) returns text
language sql immutable as $$
  select regexp_replace(case
    when x >= 1e9 then to_char(x / 1e9, 'FM999990.0') || ' billion'
    when x >= 1e6 then to_char(x / 1e6, 'FM999990.0') || ' million'
    when x >= 1e4 then to_char(round(x, -3), 'FM999,999,999')
    when x >= 100 then to_char(round(x), 'FM999,999')
    else to_char(x, 'FM990.0') end, '\.0($| )', '\1')
$$;

create or replace function published.fmt_qty(v numeric, unit text) returns text
language sql immutable as $$
  select published.fmt_num(v * s.factor) || ' ' || s.label from published.qty_scale(unit) s
$$;

create or replace function published.fmt_pct(x numeric) returns text
language sql immutable as $$ select case when x < 0.005 then 'under 1' else round(100 * x)::text end || '%' $$;

-- Twenty years of one series for the named countries, in display units, rounded to four significant figures.
create or replace function published.insight_lines(p_key text, p_isos text[], p_to int, p_factor numeric) returns jsonb
language sql stable as $$
  select jsonb_build_object('type', 'lines', 'from', p_to - 19, 'to', p_to, 'lines', jsonb_agg(
    jsonb_build_object('iso', s.iso_alpha3, 'name', published.short_country(s.country_name), 'vals', (
      select jsonb_agg(case when u.v is null or u.v = 0 then u.v
                            else round(u.v * p_factor, (3 - floor(log(abs(u.v * p_factor))))::int) end order by g)
      from generate_series(p_to - 19, p_to) g
      left join lateral (select x.v::numeric v from unnest(s.years, s.vals) x(y, v) where x.y = g) u on true))
    order by array_position(p_isos, s.iso_alpha3)))
  from published.series s
  where s.series_key = p_key and s.iso_alpha3 = any(p_isos)
$$;

