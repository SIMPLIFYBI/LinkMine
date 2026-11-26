-- Run in the Intelligence project's SQL editor. Reads aggregate counts and source metadata only.
with coverage as (
  select run.source_id, run.dataset_key, count(*) as campaign_count,
    max(campaign.ingested_at) as last_ingested_at,
    case
      when campaign.source_record_id is null then 'no_source_record'
      when source.id is null then 'incomplete_source_chain'
      else 'linked_to_source'
    end as provenance_status
  from mining.drill_campaign campaign
  left join prov.source_record record on record.id = campaign.source_record_id
  left join prov.source_run run on run.id = record.source_run_id
  left join prov.source source on source.id = run.source_id
  group by run.source_id, run.dataset_key, provenance_status
)
select jsonb_build_object(
  'table', 'mining.drill_campaign',
  'campaign_count', coalesce(sum(coverage.campaign_count), 0),
  'sources', coalesce(jsonb_agg(jsonb_build_object(
    'source_code', source.source_code,
    'dataset_key', coverage.dataset_key,
    'name', source.name,
    'publisher', source.publisher,
    'publisher_url', case when source.auth_required is false then source.base_url end,
    'licence', source.licence_name,
    'licence_url', source.licence_url,
    'attribution', source.attribution_text,
    'last_ingested_at', coverage.last_ingested_at,
    'campaign_count', coverage.campaign_count,
    'provenance_status', coverage.provenance_status
  ) order by source.source_code, coverage.dataset_key, coverage.provenance_status), '[]'::jsonb)
) as provenance
from coverage
left join prov.source source on source.id = coverage.source_id;
