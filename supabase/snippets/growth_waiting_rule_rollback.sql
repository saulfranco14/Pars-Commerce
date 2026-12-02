-- Reverts 20261202000002_growth_waiting_rule.sql: brings back the day-3 WhatsApp follow-up for Tlaco.
-- Leads already moved to «Sin respuesta» stay there.
BEGIN;

CREATE OR REPLACE FUNCTION public.growth_leads_next_step()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_moved boolean := NEW.stage IS DISTINCT FROM OLD.stage
    OR NEW.whatsapp_attempts IS DISTINCT FROM OLD.whatsapp_attempts
    OR NEW.last_whatsapp_at IS DISTINCT FROM OLD.last_whatsapp_at
    OR NEW.snoozed_until IS DISTINCT FROM OLD.snoozed_until
    OR NEW.appointment_at IS DISTINCT FROM OLD.appointment_at;
  v_note_set boolean := NEW.next_step_note IS DISTINCT FROM OLD.next_step_note;
BEGIN
  IF NOT v_moved AND NEW.next_step_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.stage IN ('registrado', 'descartado') THEN
    NEW.appointment_at := NULL;
  END IF;

  IF NEW.stage IN ('nuevo', 'sin_contacto', 'registrado', 'descartado', 'sin_respuesta') THEN
    NEW.next_step := NULL;
    NEW.next_step_at := NULL;
  ELSIF NEW.snoozed_until IS NOT NULL AND NEW.snoozed_until > now() THEN
    NEW.next_step := 'retomar';
    NEW.next_step_at := NEW.snoozed_until;
  ELSIF NEW.stage = 'cita' THEN
    NEW.next_step := 'visita';
    NEW.next_step_at := coalesce(NEW.appointment_at, now());
  ELSIF NEW.stage = 'contactado' AND NEW.whatsapp_attempts >= 2 THEN
    NEW.next_step := 'visita';
    NEW.next_step_at := coalesce(NEW.last_whatsapp_at, now()) + interval '7 days';
  ELSIF NEW.stage = 'contactado' THEN
    NEW.next_step := 'whatsapp';
    NEW.next_step_at := coalesce(NEW.last_whatsapp_at, now()) + interval '3 days';
  ELSE
    -- caliente / conversando: write today.
    NEW.next_step := 'whatsapp';
    NEW.next_step_at := now();
  END IF;

  IF v_moved AND NOT v_note_set THEN
    NEW.next_step_note := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP FUNCTION IF EXISTS public.growth_expire_waiting(uuid, integer);

-- Waiting prospects get their follow-up date again (setting it again fires the trigger, which recomputes it).
UPDATE public.growth_leads g SET next_step_at = NULL WHERE g.stage = 'contactado' AND g.next_step_at IS NULL AND g.workspace_id = '00000000-0000-4000-8000-000000000001';

COMMIT;
