-- Run in the Intelligence SQL Editor. Reads aggregate source metadata only.
-- Table list comes from the inventory's direct foreign keys to prov.source_record.id.
with records(table_id, source_record_id) as (
  select 'core.asset', "source_record_id" from "core"."asset"
  union all
  select 'core.asset_match', "source_record_id" from "core"."asset_match"
  union all
  select 'core.country_indicator', "source_record_id" from "core"."country_indicator"
  union all
  select 'core.document', "source_record_id" from "core"."document"
  union all
  select 'core.event', "source_record_id" from "core"."event"
  union all
  select 'core.interest', "source_record_id" from "core"."interest"
  union all
  select 'core.jurisdiction', "source_record_id" from "core"."jurisdiction"
  union all
  select 'core.labour_demand', "source_record_id" from "core"."labour_demand"
  union all
  select 'core.organisation', "source_record_id" from "core"."organisation"
  union all
  select 'core.organisation_alias', "source_record_id" from "core"."organisation_alias"
  union all
  select 'core.organisation_identifier', "source_record_id" from "core"."organisation_identifier"
  union all
  select 'core.organisation_match', "source_record_id" from "core"."organisation_match"
  union all
  select 'core.organisation_relationship', "source_record_id" from "core"."organisation_relationship"
  union all
  select 'core.price_observation', "source_record_id" from "core"."price_observation"
  union all
  select 'core.sector_earnings', "source_record_id" from "core"."sector_earnings"
  union all
  select 'core.sector_employment', "source_record_id" from "core"."sector_employment"
  union all
  select 'core.sector_safety', "source_record_id" from "core"."sector_safety"
  union all
  select 'core.supply_relationship', "source_record_id" from "core"."supply_relationship"
  union all
  select 'industry.blast_furnace_relining', "source_record_id" from "industry"."blast_furnace_relining"
  union all
  select 'industry.furnace_unit', "source_record_id" from "industry"."furnace_unit"
  union all
  select 'industry.plant', "source_record_id" from "industry"."plant"
  union all
  select 'industry.plant_capacity', "source_record_id" from "industry"."plant_capacity"
  union all
  select 'industry.plant_production', "source_record_id" from "industry"."plant_production"
  union all
  select 'mining.country_commodity_statistic', "source_record_id" from "mining"."country_commodity_statistic"
  union all
  select 'mining.development_project', "source_record_id" from "mining"."development_project"
  union all
  select 'mining.drill_campaign', "source_record_id" from "mining"."drill_campaign"
  union all
  select 'mining.drillhole', "source_record_id" from "mining"."drillhole"
  union all
  select 'mining.exploration_expenditure', "source_record_id" from "mining"."exploration_expenditure"
  union all
  select 'mining.production_period', "source_record_id" from "mining"."production_period"
  union all
  select 'mining.resource_estimate', "source_record_id" from "mining"."resource_estimate"
  union all
  select 'mining.site', "source_record_id" from "mining"."site"
  union all
  select 'mining.tenement', "source_record_id" from "mining"."tenement"
  union all
  select 'petroleum.basin', "source_record_id" from "petroleum"."basin"
  union all
  select 'petroleum.country_product_statistic', "source_record_id" from "petroleum"."country_product_statistic"
  union all
  select 'petroleum.development_project', "source_record_id" from "petroleum"."development_project"
  union all
  select 'petroleum.discovery', "source_record_id" from "petroleum"."discovery"
  union all
  select 'petroleum.exploration_expenditure', "source_record_id" from "petroleum"."exploration_expenditure"
  union all
  select 'petroleum.facility', "source_record_id" from "petroleum"."facility"
  union all
  select 'petroleum.field', "source_record_id" from "petroleum"."field"
  union all
  select 'petroleum.field_extends_into', "source_record_id" from "petroleum"."field_extends_into"
  union all
  select 'petroleum.field_investment', "source_record_id" from "petroleum"."field_investment"
  union all
  select 'petroleum.licence', "source_record_id" from "petroleum"."licence"
  union all
  select 'petroleum.pipeline', "source_record_id" from "petroleum"."pipeline"
  union all
  select 'petroleum.play', "source_record_id" from "petroleum"."play"
  union all
  select 'petroleum.production_monthly', "source_record_id" from "petroleum"."production_monthly"
  union all
  select 'petroleum.reserve_estimate', "source_record_id" from "petroleum"."reserve_estimate"
  union all
  select 'petroleum.reservoir', "source_record_id" from "petroleum"."reservoir"
  union all
  select 'petroleum.well', "source_record_id" from "petroleum"."well"
  union all
  select 'petroleum.well_event', "source_record_id" from "petroleum"."well_event"
  union all
  select 'petroleum.wellbore', "source_record_id" from "petroleum"."wellbore"
  union all
  select 'power.country_source_statistic', "source_record_id" from "power"."country_source_statistic"
  union all
  select 'power.plant', "source_record_id" from "power"."plant"
  union all
  select 'power.plant_unit', "source_record_id" from "power"."plant_unit"
), classified as (
  select records.table_id, source.id as source_id, run.dataset_key,
    case when records.source_record_id is null then 'no_source_record'
      when source.id is null then 'incomplete_source_chain' else 'linked_to_source' end as provenance_status
  from records
  left join prov.source_record sr on sr.id = records.source_record_id
  left join prov.source_run run on run.id = sr.source_run_id
  left join prov.source source on source.id = run.source_id
), counts as (
  select table_id, source_id, dataset_key, provenance_status, count(*) as row_count
  from classified
  group by table_id, source_id, dataset_key, provenance_status
), summaries as (
  select counts.table_id, jsonb_build_object(
    'row_count', sum(counts.row_count),
    'unattributed_count', coalesce(sum(counts.row_count) filter (where counts.provenance_status <> 'linked_to_source'), 0),
    'sources', coalesce(jsonb_agg(jsonb_build_object(
      'code', source.source_code, 'name', source.name, 'publisher', source.publisher,
      'dataset', counts.dataset_key, 'row_count', counts.row_count,
      'licence', source.licence_name, 'licence_url', source.licence_url,
      'publisher_url', case when source.auth_required is false then source.base_url end
    ) order by source.source_code, counts.dataset_key) filter (where counts.provenance_status = 'linked_to_source'), '[]'::jsonb)
  ) as summary
  from counts left join prov.source source on source.id = counts.source_id
  group by counts.table_id
), inventory(table_id) as (
  values ('core.asset'),
         ('core.asset_match'),
         ('core.country_indicator'),
         ('core.document'),
         ('core.event'),
         ('core.interest'),
         ('core.jurisdiction'),
         ('core.labour_demand'),
         ('core.organisation'),
         ('core.organisation_alias'),
         ('core.organisation_identifier'),
         ('core.organisation_match'),
         ('core.organisation_relationship'),
         ('core.price_observation'),
         ('core.sector_earnings'),
         ('core.sector_employment'),
         ('core.sector_safety'),
         ('core.supply_relationship'),
         ('industry.blast_furnace_relining'),
         ('industry.furnace_unit'),
         ('industry.plant'),
         ('industry.plant_capacity'),
         ('industry.plant_production'),
         ('mining.country_commodity_statistic'),
         ('mining.development_project'),
         ('mining.drill_campaign'),
         ('mining.drillhole'),
         ('mining.exploration_expenditure'),
         ('mining.production_period'),
         ('mining.resource_estimate'),
         ('mining.site'),
         ('mining.tenement'),
         ('petroleum.basin'),
         ('petroleum.country_product_statistic'),
         ('petroleum.development_project'),
         ('petroleum.discovery'),
         ('petroleum.exploration_expenditure'),
         ('petroleum.facility'),
         ('petroleum.field'),
         ('petroleum.field_extends_into'),
         ('petroleum.field_investment'),
         ('petroleum.licence'),
         ('petroleum.pipeline'),
         ('petroleum.play'),
         ('petroleum.production_monthly'),
         ('petroleum.reserve_estimate'),
         ('petroleum.reservoir'),
         ('petroleum.well'),
         ('petroleum.well_event'),
         ('petroleum.wellbore'),
         ('power.country_source_statistic'),
         ('power.plant'),
         ('power.plant_unit')
)
select jsonb_build_object('checked_on', current_date, 'tables',
  jsonb_object_agg(inventory.table_id, coalesce(summaries.summary,
    '{"row_count":0,"unattributed_count":0,"sources":[]}'::jsonb) order by inventory.table_id)) as provenance
from inventory left join summaries using (table_id);
