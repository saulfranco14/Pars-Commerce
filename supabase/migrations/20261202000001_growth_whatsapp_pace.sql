-- WhatsApp pace: each person can pause their own WhatsApp (their number got restricted or they want a break).
-- The daily cap, the hourly cap and the wait between sends are computed in the app from growth_lead_events.
ALTER TABLE public.growth_members
  ADD COLUMN IF NOT EXISTS whatsapp_paused_until timestamptz,
  ADD COLUMN IF NOT EXISTS whatsapp_paused_at timestamptz;

-- The first message asks permission and carries no link: the page goes in the «si» message once they answer.
-- Variant B (with link) is archived, not deleted, so past sends keep their template.
UPDATE public.growth_templates t SET status = 'archived'
WHERE t.workspace_id = '00000000-0000-4000-8000-000000000001'
  AND t.channel = 'whatsapp'
  AND t.giro IS NULL
  AND t.step = 'm1'
  AND t.variant IN ('A', 'B')
  AND t.status <> 'archived';

SELECT public.growth_save_template_version('whatsapp', NULL, 'm1', 'C', NULL,
$copy${saludo_negocio} Soy {nombre}, de Tlaco, aquí de {municipio}. Le hice 4 anuncios gratis para su Estado de WhatsApp; usted solo les pone su precio. ¿Se los mando por aquí?

Si no le interesa, me dice y no le vuelvo a escribir.$copy$, NULL);
