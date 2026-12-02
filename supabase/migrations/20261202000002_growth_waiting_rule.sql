-- Tlaco no longer sends a second cold WhatsApp: a prospect who got the first message and did not answer
-- is «Esperando respuesta» with no next step (never «vencido»), and after 7 days moves to «Sin respuesta».
-- Business workspaces keep their day-3 follow-up.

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
  ELSIF NEW.stage = 'contactado' AND NEW.workspace_id = '00000000-0000-4000-8000-000000000001' THEN
    NEW.next_step := NULL;
    NEW.next_step_at := NULL;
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

-- Runs when someone opens Prospectos (no cron): Tlaco prospects waiting 7 days pass to «Sin respuesta».
CREATE OR REPLACE FUNCTION public.growth_expire_waiting(p_workspace_id uuid, p_days integer DEFAULT 7)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  IF p_workspace_id IS DISTINCT FROM '00000000-0000-4000-8000-000000000001'::uuid THEN
    RETURN 0;
  END IF;

  WITH expired AS (
    UPDATE public.growth_leads g
    SET stage = 'sin_respuesta',
        phone_status = CASE WHEN g.phone_status = 'enviado' THEN 'sin_respuesta' ELSE g.phone_status END,
        updated_at = now()
    WHERE g.workspace_id = p_workspace_id
      AND g.stage = 'contactado'
      AND coalesce(g.last_whatsapp_at, g.last_activity_at, g.updated_at) < now() - make_interval(days => p_days)
    RETURNING g.id
  ), logged AS (
    INSERT INTO public.growth_lead_events (lead_id, type, actor, payload)
    SELECT e.id, 'no_answer_auto', 'system', jsonb_build_object('days', p_days) FROM expired e
    RETURNING 1
  )
  SELECT count(*) INTO v_count FROM logged;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.growth_expire_waiting(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.growth_expire_waiting(uuid, integer) TO service_role;

-- Prospects already waiting lose the day-3 follow-up they had pending.
UPDATE public.growth_leads g SET next_step = NULL, next_step_at = NULL
WHERE g.workspace_id = '00000000-0000-4000-8000-000000000001'
  AND g.stage = 'contactado'
  AND g.next_step_at IS NOT NULL;
