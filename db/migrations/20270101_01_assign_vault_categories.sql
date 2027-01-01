-- The same assignments are available from the local admin review page.
-- This is a single idempotent statement. Skip existing categories, changed
-- revisions and retired or renamed categories. Keep the returned revisions
-- if applying directly, so any later undo can check for subsequent edits.
with reviewed (resource_id, resource_slug, reviewed_at, category_id, category_slug) as (
  values
    ('6b941ccc-36ca-4471-8918-8278446ad1ca', 'connected-mine-real-time-operations-dashboard', '2026-12-15T01:28:19.978049+00:00', 'b8ae2eaa-d333-44a1-b247-e624ec027afe', 'dashboards'),
    ('62b886b1-d66d-41a1-be34-3311a639856d', 'coretrack-digital-core-tracking-platform', '2026-12-15T01:28:19.1596+00:00', '8ee55823-7918-48c4-b486-fb9686c3d725', 'geology'),
    ('e792d0db-8497-4265-8f5c-21b721b14e25', 'eigenform-recursive-ai-discovery-platform', '2026-12-15T01:28:19.1596+00:00', '67a22c61-8b98-43c4-bde3-69b8de35eecc', 'apps'),
    ('82c6fbdd-f40a-49ec-b099-d4c30fb322c8', 'fastgeo-ai-geological-logging-platform', '2026-12-15T01:28:19.978049+00:00', '8ee55823-7918-48c4-b486-fb9686c3d725', 'geology'),
    ('fde24ab8-1976-4a8e-859a-f6af0c87d2bb', 'fms-live-open-pit-fleet-management-platform', '2026-12-15T01:28:19.1596+00:00', 'b8ae2eaa-d333-44a1-b247-e624ec027afe', 'dashboards'),
    ('ad94c836-986c-4bca-b148-203bcb496908', 'ge-sigma-integrated-geosciences-services', '2026-12-15T01:28:19.978049+00:00', '8ee55823-7918-48c4-b486-fb9686c3d725', 'geology'),
    ('599921f3-168a-41dc-820e-c792e5814202', 'geologize-practical-geocommunication-training-bundle', '2026-12-15T01:28:19.1596+00:00', '84cdafe0-9912-43bd-8cb5-b2e09463e7d6', 'training'),
    ('e49bdeba-22f4-4028-bcda-2443626d60ae', 'minemage-short-interval-control-platform', '2026-12-15T01:28:19.1596+00:00', 'b8ae2eaa-d333-44a1-b247-e624ec027afe', 'dashboards'),
    ('351e265d-c940-4ad8-8d99-37e9872c13b2', 'mithril-delvepath-directional-survey-calculator', '2026-12-15T01:28:19.1596+00:00', '5f081043-91bb-4aee-98b3-683d27b769d1', 'drill_blast'),
    ('ada4eae1-b667-496b-a6dc-66b34d8ffb81', 'radixplore-ai-mineral-exploration-intelligence', '2026-12-15T01:28:19.1596+00:00', '8ee55823-7918-48c4-b486-fb9686c3d725', 'geology'),
    ('d0533ef1-d05b-40c4-b480-8e391d13f60a', 'rock-it-field-operations-data-platform', '2026-12-15T01:28:19.1596+00:00', '5f081043-91bb-4aee-98b3-683d27b769d1', 'drill_blast'),
    ('3c333d9d-d604-449b-917c-eb5ddf95aa4c', 'smartmine-x-intelligent-mining-operating-system', '2026-12-15T01:28:19.1596+00:00', '67a22c61-8b98-43c4-bde3-69b8de35eecc', 'apps'),
    ('17b2fe17-cbd7-40c8-83ba-5bce2e987d4f', 'smp-365-safety-management-platform', '2026-12-15T01:28:19.1596+00:00', 'b264dbe8-1204-4291-966d-28d550d2c32a', 'hse'),
    ('89d9946e-a555-48a4-acac-7a5698c7d6e0', 'workmine-connected-mine-operations-platform', '2026-12-15T01:28:19.1596+00:00', '8cf38c19-cc41-49fd-b8d2-d0ef945bff46', 'mine_planning')
)
update public.resources as resource
set category_id = category.id
from reviewed
join public.resource_categories as category
  on category.id = reviewed.category_id::uuid
 and category.slug = reviewed.category_slug
 and category.is_active
where resource.id = reviewed.resource_id::uuid
  and resource.slug = reviewed.resource_slug
  and resource.updated_at = reviewed.reviewed_at::timestamptz
  and resource.status = 'approved'
  and resource.category_id is null
returning resource.id, resource.slug, resource.category_id, resource.updated_at;
