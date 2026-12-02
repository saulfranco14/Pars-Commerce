-- The first WhatsApp goes back to carrying the prospect's page: with the link they open it, edit their ads
-- and download them, which the permission-only message (C) lost. C is archived, not deleted.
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
