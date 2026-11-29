-- Brings back first-message variant A (no link): reactivates its latest version.
UPDATE public.growth_templates t SET status = 'active'
WHERE t.id = (
  SELECT id FROM public.growth_templates
  WHERE workspace_id = '00000000-0000-4000-8000-000000000001'
    AND channel = 'whatsapp' AND step = 'm1' AND variant = 'A'
  ORDER BY version DESC
  LIMIT 1
);
