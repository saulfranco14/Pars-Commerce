-- Reverts 20261203000001_growth_pages_visits_search.sql. Hours, references, colors and pages chosen meanwhile are lost;
-- visits already booked stay. Roll the app back first: it reads the columns this drops.
BEGIN;

DROP FUNCTION IF EXISTS public.growth_search_leads(uuid, uuid, text[], double precision, double precision, integer, boolean, integer);
DROP FUNCTION IF EXISTS public.growth_book_visit(text, timestamptz, integer, uuid, jsonb);

CREATE OR REPLACE FUNCTION public.growth_track_link(p_token_hash text, p_event text, p_seconds integer DEFAULT NULL::integer, p_payload jsonb DEFAULT NULL::jsonb)
 RETURNS TABLE(lead_id uuid, business_name text, municipio text, view_count integer, became_hot boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_link public.growth_lead_links;
  v_lead public.growth_leads;
  v_hot boolean := false;
BEGIN
  IF p_event NOT IN ('para_viewed', 'para_seconds', 'para_left', 'claim_clicked', 'help_clicked', 'objection_chosen', 'visit_requested',
                     'ad_edited', 'ads_downloaded', 'ads_shared', 'zone_opened', 'signup_started') THEN
    RAISE EXCEPTION 'UNKNOWN_LINK_EVENT';
  END IF;
  IF p_payload IS NOT NULL AND jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'INVALID_LINK_PAYLOAD';
  END IF;

  SELECT * INTO v_link FROM public.growth_lead_links l
  WHERE l.token_hash = p_token_hash AND l.purpose = 'para' AND l.revoked_at IS NULL AND l.expires_at > now()
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF p_event = 'para_viewed' THEN
    UPDATE public.growth_lead_links l SET view_count = l.view_count + 1, last_viewed_at = now()
    WHERE l.id = v_link.id RETURNING l.* INTO v_link;
  END IF;

  SELECT * INTO v_lead FROM public.growth_leads WHERE id = v_link.lead_id FOR UPDATE;
  IF p_event IN ('para_viewed', 'claim_clicked', 'visit_requested', 'ad_edited', 'ads_downloaded', 'ads_shared', 'signup_started')
     AND v_lead.stage IN ('nuevo', 'contactado') THEN
    v_hot := true;
  END IF;

  UPDATE public.growth_leads g SET
    stage = CASE WHEN v_hot THEN 'caliente' ELSE g.stage END,
    last_activity_at = now(),
    updated_at = now()
  WHERE g.id = v_lead.id;

  -- seconds and view_count come from the server, never from the payload.
  INSERT INTO public.growth_lead_events (lead_id, type, channel, actor, template_id, payload)
  VALUES (v_lead.id, p_event, v_link.channel, 'prospect', v_link.template_id,
          jsonb_strip_nulls(coalesce(p_payload, '{}'::jsonb) || jsonb_build_object('seconds', p_seconds, 'view_count', v_link.view_count)));

  RETURN QUERY SELECT v_lead.id, v_lead.business_name, v_lead.municipio, v_link.view_count, v_hot;
END;
$function$;

CREATE OR REPLACE FUNCTION public.growth_add_lead(p_workspace_id uuid, p_actor_id uuid, p_row jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_phone text := nullif(btrim(coalesce(p_row->>'phone_e164', '')), '');
  v_email text := lower(nullif(btrim(coalesce(p_row->>'email', '')), ''));
  v_name text := btrim(coalesce(p_row->>'business_name', ''));
  v_owner record;
  v_lead public.growth_leads;
BEGIN
  IF public.growth_member_role(p_workspace_id, p_actor_id) IS NULL THEN
    RAISE EXCEPTION 'NOT_A_MEMBER';
  END IF;
  IF char_length(v_name) NOT BETWEEN 2 AND 160 THEN
    RAISE EXCEPTION 'INVALID_NAME';
  END IF;
  IF v_phone IS NULL AND v_email IS NULL THEN
    RAISE EXCEPTION 'CONTACT_REQUIRED';
  END IF;
  IF v_phone IS NOT NULL AND v_phone !~ '^\+52[0-9]{10}$' THEN
    RAISE EXCEPTION 'INVALID_PHONE';
  END IF;
  IF v_email IS NOT NULL AND v_email !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' THEN
    RAISE EXCEPTION 'INVALID_EMAIL';
  END IF;
  IF nullif(btrim(coalesce(p_row->>'giro', '')), '') IS NULL OR nullif(btrim(coalesce(p_row->>'municipio', '')), '') IS NULL THEN
    RAISE EXCEPTION 'GIRO_AND_MUNICIPIO_REQUIRED';
  END IF;

  -- Serializes two people saving the same contact at the same time.
  PERFORM pg_advisory_xact_lock(hashtext('growth_contact:' || p_workspace_id || ':' || coalesce(v_phone, '') || ':' || coalesce(v_email, '')));

  SELECT * INTO v_owner FROM public.growth_contact_owner(p_workspace_id, v_phone, v_email);
  IF FOUND THEN
    RETURN jsonb_build_object('status', 'conflict', 'lead_id', v_owner.lead_id, 'owner_name', v_owner.owner_name,
      'stage', v_owner.stage, 'since', v_owner.since, 'suppressed', v_owner.suppressed);
  END IF;
  IF public.growth_is_suppressed(v_phone, v_email, p_workspace_id) THEN
    RETURN jsonb_build_object('status', 'suppressed');
  END IF;

  INSERT INTO public.growth_leads (
    workspace_id, business_name, giro, catalog_template_key, municipio, colonia, address,
    lat, lng, phone_e164, email, source, source_detail, owner_user_id, owned_at, last_activity_at
  ) VALUES (
    p_workspace_id, v_name, btrim(p_row->>'giro'), nullif(btrim(coalesce(p_row->>'giro', '')), ''),
    btrim(p_row->>'municipio'), nullif(btrim(coalesce(p_row->>'colonia', '')), ''), nullif(btrim(coalesce(p_row->>'address', '')), ''),
    (nullif(p_row->>'lat', ''))::double precision, (nullif(p_row->>'lng', ''))::double precision,
    v_phone, v_email, 'manual', nullif(left(btrim(coalesce(p_row->>'source_detail', '')), 40), ''),
    p_actor_id, now(), now()
  ) RETURNING * INTO v_lead;

  UPDATE public.growth_leads g
  SET next_channel = public.growth_next_channel(g),
      stage = CASE WHEN public.growth_next_channel(g) = 'ninguno' THEN 'sin_contacto' ELSE g.stage END
  WHERE g.id = v_lead.id;

  INSERT INTO public.growth_lead_events (lead_id, type, actor, actor_user_id, payload)
  VALUES (v_lead.id, 'lead_added', 'operator', p_actor_id,
          jsonb_strip_nulls(jsonb_build_object('source_detail', p_row->>'source_detail', 'note', nullif(left(btrim(coalesce(p_row->>'note', '')), 280), ''))));

  RETURN jsonb_build_object('status', 'created', 'lead_id', v_lead.id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.growth_map_points(p_workspace_id uuid, p_actor_id uuid, p_min_lat double precision, p_min_lng double precision, p_max_lat double precision, p_max_lng double precision, p_giro text DEFAULT NULL::text, p_owner text DEFAULT NULL::text, p_limit integer DEFAULT 2000)
 RETURNS TABLE(id uuid, business_name text, giro text, municipio text, colonia text, lat double precision, lng double precision, stage text, owner_user_id uuid, has_phone boolean, total bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_role text := public.growth_member_role(p_workspace_id, p_actor_id);
  v_zones jsonb;
  v_owner uuid := CASE WHEN p_owner ~ '^[0-9a-f-]{36}$' THEN p_owner::uuid END;
BEGIN
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'NOT_A_MEMBER';
  END IF;
  SELECT m.zones INTO v_zones FROM public.growth_members m WHERE m.workspace_id = p_workspace_id AND m.user_id = p_actor_id;

  RETURN QUERY
  SELECT g.id, g.business_name, g.giro, g.municipio, g.colonia, g.lat, g.lng, g.stage, g.owner_user_id,
         g.phone_e164 IS NOT NULL, count(*) OVER ()
  FROM public.growth_leads g
  WHERE g.workspace_id = p_workspace_id
    AND g.lat BETWEEN p_min_lat AND p_max_lat
    AND g.lng BETWEEN p_min_lng AND p_max_lng
    AND (p_giro IS NULL OR g.giro = p_giro)
    AND (v_role = 'coordinador' OR g.owner_user_id = p_actor_id
         OR (g.owner_user_id IS NULL AND public.growth_in_zones(g.municipio, g.colonia, v_zones)))
    AND (p_owner IS NULL OR p_owner = 'all'
         OR (p_owner = 'me' AND g.owner_user_id = p_actor_id)
         OR (p_owner = 'none' AND g.owner_user_id IS NULL)
         OR (v_owner IS NOT NULL AND g.owner_user_id = v_owner))
  -- Worked prospects first, then a stable sample of the rest.
  ORDER BY (g.stage NOT IN ('nuevo', 'sin_contacto')) DESC, hashtext(g.id::text)
  LIMIT greatest(1, least(p_limit, 3000));
END;
$function$;

CREATE OR REPLACE FUNCTION public.growth_upsert_leads(p_rows jsonb, p_workspace_id uuid DEFAULT '00000000-0000-4000-8000-000000000001'::uuid)
 RETURNS TABLE(inserted integer, updated integer, merged_contacts integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row jsonb;
  v_phone text;
  v_email text;
  v_denue text;
  v_is_insert boolean;
  v_id uuid;
  v_inserted integer := 0;
  v_updated integer := 0;
  v_merged integer := 0;
BEGIN
  IF jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'ROWS_MUST_BE_ARRAY';
  END IF;

  FOR v_row IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    v_denue := nullif(btrim(v_row->>'denue_id'), '');
    v_phone := nullif(btrim(v_row->>'phone_e164'), '');
    v_email := lower(nullif(btrim(v_row->>'email'), ''));

    IF v_phone IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.growth_leads g
      WHERE g.workspace_id = p_workspace_id AND g.phone_e164 = v_phone AND g.denue_id IS DISTINCT FROM v_denue
    ) THEN
      v_phone := NULL;
      v_merged := v_merged + 1;
    END IF;
    IF v_email IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.growth_leads g
      WHERE g.workspace_id = p_workspace_id AND lower(g.email) = v_email AND g.denue_id IS DISTINCT FROM v_denue
    ) THEN
      v_email := NULL;
      v_merged := v_merged + 1;
    END IF;

    INSERT INTO public.growth_leads AS g (
      workspace_id, denue_id, business_name, legal_name, giro, catalog_template_key, activity, staff_range,
      municipio, colonia, address, postal_code, lat, lng, phone_e164, email, website, source, source_detail
    ) VALUES (
      p_workspace_id,
      v_denue,
      btrim(v_row->>'business_name'),
      nullif(btrim(v_row->>'legal_name'), ''),
      btrim(v_row->>'giro'),
      nullif(btrim(v_row->>'catalog_template_key'), ''),
      nullif(btrim(v_row->>'activity'), ''),
      nullif(btrim(v_row->>'staff_range'), ''),
      btrim(v_row->>'municipio'),
      nullif(btrim(v_row->>'colonia'), ''),
      nullif(btrim(v_row->>'address'), ''),
      nullif(btrim(v_row->>'postal_code'), ''),
      (nullif(v_row->>'lat', ''))::double precision,
      (nullif(v_row->>'lng', ''))::double precision,
      v_phone,
      v_email,
      nullif(btrim(v_row->>'website'), ''),
      coalesce(nullif(btrim(v_row->>'source'), ''), 'denue'),
      nullif(btrim(v_row->>'source_detail'), '')
    )
    ON CONFLICT (workspace_id, denue_id) DO UPDATE SET
      business_name = EXCLUDED.business_name,
      legal_name = EXCLUDED.legal_name,
      activity = EXCLUDED.activity,
      staff_range = EXCLUDED.staff_range,
      colonia = EXCLUDED.colonia,
      address = EXCLUDED.address,
      postal_code = EXCLUDED.postal_code,
      lat = EXCLUDED.lat,
      lng = EXCLUDED.lng,
      phone_e164 = coalesce(g.phone_e164, EXCLUDED.phone_e164),
      email = coalesce(g.email, EXCLUDED.email),
      website = coalesce(EXCLUDED.website, g.website),
      updated_at = now()
    RETURNING (xmax = 0), g.id INTO v_is_insert, v_id;

    UPDATE public.growth_leads g
    SET next_channel = public.growth_next_channel(g),
        stage = CASE WHEN g.stage = 'nuevo' AND public.growth_next_channel(g) = 'ninguno' THEN 'sin_contacto' ELSE g.stage END
    WHERE g.id = v_id;

    IF v_is_insert THEN v_inserted := v_inserted + 1; ELSE v_updated := v_updated + 1; END IF;
  END LOOP;

  RETURN QUERY SELECT v_inserted, v_updated, v_merged;
END;
$function$;

CREATE OR REPLACE FUNCTION public.growth_remove_prospect_data(p_token_hash text)
 RETURNS TABLE(lead_id uuid, business_name text, municipio text, workspace_id uuid, owner_user_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_link public.growth_lead_links;
  v_lead public.growth_leads;
BEGIN
  SELECT * INTO v_link FROM public.growth_lead_links l
  WHERE l.token_hash = p_token_hash AND l.purpose = 'para' AND l.revoked_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT * INTO v_lead FROM public.growth_leads g WHERE g.id = v_link.lead_id;
  IF v_lead.stage <> 'registrado' THEN
    PERFORM public.growth_record_outcome(v_lead.id, 'unsubscribed', 'prospect', jsonb_build_object('reason', 'quitar_datos'), NULL, NULL, NULL);
  END IF;
  UPDATE public.growth_leads g SET ad_edits = '{}'::jsonb, updated_at = now() WHERE g.id = v_lead.id;
  UPDATE public.growth_lead_links l SET revoked_at = now() WHERE l.lead_id = v_lead.id AND l.revoked_at IS NULL;

  RETURN QUERY SELECT v_lead.id, v_lead.business_name, v_lead.municipio, v_lead.workspace_id, v_lead.owner_user_id;
END;
$function$;

DROP FUNCTION public.growth_save_template_version(text, text, text, text, text, text, uuid, uuid, text);
CREATE OR REPLACE FUNCTION public.growth_save_template_version(p_channel text, p_giro text, p_step text, p_variant text, p_subject text, p_body text, p_created_by uuid, p_workspace_id uuid DEFAULT '00000000-0000-4000-8000-000000000001'::uuid)
 RETURNS growth_templates
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_next integer;
  v_row public.growth_templates;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('growth_template:' || p_workspace_id || ':' || p_channel || ':' || coalesce(p_giro, '') || ':' || p_step || ':' || p_variant));

  SELECT coalesce(max(t.version), 0) + 1 INTO v_next
  FROM public.growth_templates t
  WHERE t.workspace_id = p_workspace_id AND t.channel = p_channel AND coalesce(t.giro, '') = coalesce(p_giro, '')
    AND t.step = p_step AND t.variant = p_variant;

  UPDATE public.growth_templates t SET status = 'archived'
  WHERE t.workspace_id = p_workspace_id AND t.channel = p_channel AND coalesce(t.giro, '') = coalesce(p_giro, '')
    AND t.step = p_step AND t.variant = p_variant AND t.status <> 'archived';

  INSERT INTO public.growth_templates (workspace_id, channel, giro, step, variant, version, subject, body, status, created_by)
  VALUES (p_workspace_id, p_channel, nullif(p_giro, ''), p_step, p_variant, v_next, nullif(p_subject, ''), p_body, 'active', p_created_by)
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$function$;
REVOKE ALL ON FUNCTION public.growth_save_template_version(text, text, text, text, text, text, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.growth_save_template_version(text, text, text, text, text, text, uuid, uuid) TO service_role;

-- Each message goes back to the text it had before; the «mandar_*» ones did not exist.
DELETE FROM public.growth_templates WHERE step IN ('mandar_anuncios', 'mandar_tienda', 'mandar_visita', 'mandar_guardar');
DELETE FROM public.growth_templates t
WHERE t.workspace_id = '00000000-0000-4000-8000-000000000001' AND t.channel = 'whatsapp' AND t.giro IS NULL AND t.variant = 'A'
  AND t.step IN ('vio_tienda', 'si', 'objecion_whatsapp', 'objecion_tiempo', 'objecion_costo', 'post_visita', 'ultimo') AND t.status <> 'archived' AND t.page IS NOT NULL AND t.created_by IS NULL;
UPDATE public.growth_templates t SET status = 'active'
WHERE t.id IN (
  SELECT DISTINCT ON (x.step) x.id FROM public.growth_templates x
  WHERE x.workspace_id = '00000000-0000-4000-8000-000000000001' AND x.channel = 'whatsapp' AND x.giro IS NULL AND x.variant = 'A' AND x.step IN ('vio_tienda', 'si', 'objecion_whatsapp', 'objecion_tiempo', 'objecion_costo', 'post_visita', 'ultimo')
    AND NOT EXISTS (
      SELECT 1 FROM public.growth_templates l
      WHERE l.workspace_id = x.workspace_id AND l.channel = x.channel AND l.giro IS NULL AND l.step = x.step AND l.variant = 'A' AND l.status <> 'archived')
  ORDER BY x.step, x.version DESC
);

ALTER TABLE public.growth_templates DROP CONSTRAINT growth_templates_step_check;
ALTER TABLE public.growth_templates ADD CONSTRAINT growth_templates_step_check CHECK (step IN (
  'm1', 'seguimiento', 'si', 'vio_tienda', 'objecion_costo', 'objecion_tiempo', 'objecion_duda', 'objecion_whatsapp',
  'visita_confirmar', 'cita_recordatorio', 'post_visita', 'ultimo', 'activacion_tienda', 'activacion_mp', 'activacion_venta', 'd0', 'd3', 'd7'));
ALTER TABLE public.growth_templates DROP COLUMN page;
ALTER TABLE public.growth_members DROP COLUMN visit_hours;
DROP INDEX IF EXISTS public.growth_leads_search_idx;
ALTER TABLE public.growth_leads
  DROP COLUMN search_text,
  DROP COLUMN reference,
  DROP COLUMN contact_name,
  DROP COLUMN place_fixed_at,
  DROP COLUMN store_prefs;
DROP FUNCTION IF EXISTS public.growth_fold(text);

COMMIT;
