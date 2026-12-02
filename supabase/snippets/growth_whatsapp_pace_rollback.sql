-- Reverts 20261202000001_growth_whatsapp_pace.sql: archives the permission-first message (C),
-- brings back the latest first message with link (B) and drops the personal WhatsApp pause.
BEGIN;

UPDATE public.growth_templates t SET status = 'archived'
WHERE t.workspace_id = '00000000-0000-4000-8000-000000000001'
  AND t.channel = 'whatsapp' AND t.giro IS NULL AND t.step = 'm1' AND t.variant = 'C' AND t.status <> 'archived';

UPDATE public.growth_templates t SET status = 'active'
WHERE t.id = (
  SELECT id FROM public.growth_templates
  WHERE workspace_id = '00000000-0000-4000-8000-000000000001'
    AND channel = 'whatsapp' AND giro IS NULL AND step = 'm1' AND variant = 'B'
  ORDER BY version DESC
  LIMIT 1
);

ALTER TABLE public.growth_members DROP COLUMN IF EXISTS whatsapp_paused_until, DROP COLUMN IF EXISTS whatsapp_paused_at;

COMMIT;
