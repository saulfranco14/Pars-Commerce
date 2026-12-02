-- Reverts 20261202000003_growth_first_message_link_again.sql: back to the permission-only first message (C).
BEGIN;

UPDATE public.growth_templates t SET status = 'archived'
WHERE t.workspace_id = '00000000-0000-4000-8000-000000000001'
  AND t.channel = 'whatsapp' AND t.giro IS NULL AND t.step = 'm1' AND t.variant = 'B' AND t.status <> 'archived';

UPDATE public.growth_templates t SET status = 'active'
WHERE t.id = (
  SELECT id FROM public.growth_templates
  WHERE workspace_id = '00000000-0000-4000-8000-000000000001'
    AND channel = 'whatsapp' AND giro IS NULL AND step = 'm1' AND variant = 'C'
  ORDER BY version DESC
  LIMIT 1
);

COMMIT;
