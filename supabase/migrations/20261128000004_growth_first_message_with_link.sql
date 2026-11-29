-- The first WhatsApp always carries the prospect's «Para ti» link: variant A (no link) is retired,
-- so every first message is B. Archived, not deleted: past sends keep their template.
UPDATE public.growth_templates t SET status = 'archived'
WHERE t.workspace_id = '00000000-0000-4000-8000-000000000001'
  AND t.channel = 'whatsapp'
  AND t.step = 'm1'
  AND t.variant = 'A'
  AND t.status <> 'archived';
