-- Follow-up pages (store, visit, save), visits the prospect books by itself, places that can be corrected
-- and a search over name, street, colonia, municipio and phone that ignores accents.

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- 1. Text search ------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.growth_fold(p_text text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  SELECT translate(lower(coalesce(p_text, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc');
$function$;

ALTER TABLE public.growth_leads
  ADD COLUMN reference text CHECK (char_length(reference) <= 160),
  ADD COLUMN contact_name text CHECK (char_length(contact_name) <= 80),
  -- Set once someone who knows the place corrected it: a new DENUE import no longer moves it.
  ADD COLUMN place_fixed_at timestamptz,
  ADD COLUMN store_prefs jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(store_prefs) = 'object');

ALTER TABLE public.growth_leads
  ADD COLUMN search_text text GENERATED ALWAYS AS (
    public.growth_fold(
      business_name || ' ' || coalesce(address, '') || ' ' || coalesce(colonia, '') || ' ' || municipio || ' '
      || coalesce(reference, '') || ' ' || coalesce(phone_e164, '')
    )
  ) STORED;

CREATE INDEX growth_leads_search_idx ON public.growth_leads USING gin (search_text extensions.gin_trgm_ops);

-- Prospects this person may open that match every word, nearest first. Without words: the ones around a point.
CREATE OR REPLACE FUNCTION public.growth_search_leads(
  p_workspace_id uuid,
  p_actor_id uuid,
  p_words text[] DEFAULT NULL,
  p_lat double precision DEFAULT NULL,
  p_lng double precision DEFAULT NULL,
  p_radius_m integer DEFAULT NULL,
  p_contacted boolean DEFAULT NULL,
  p_limit integer DEFAULT 20
)
 RETURNS TABLE(id uuid, business_name text, giro text, municipio text, colonia text, address text, reference text,
   lat double precision, lng double precision, phone_e164 text, phone_status text, stage text,
   last_whatsapp_at timestamptz, appointment_at timestamptz, distance_m integer, total bigint, contacted bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_role text := public.growth_member_role(p_workspace_id, p_actor_id);
  v_zones jsonb;
  v_patterns text[];
  v_first text;
  v_box double precision := coalesce(p_radius_m, 0) / 111000.0;
BEGIN
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'NOT_A_MEMBER';
  END IF;
  SELECT m.zones INTO v_zones FROM public.growth_members m WHERE m.workspace_id = p_workspace_id AND m.user_id = p_actor_id;

  -- The longest word goes on its own so the trigram index narrows the table first.
  SELECT array_agg('%' || s.w || '%' ORDER BY char_length(s.w) DESC) INTO v_patterns
  FROM (SELECT regexp_replace(public.growth_fold(x), '[^a-z0-9]', '', 'g') AS w FROM unnest(coalesce(p_words, ARRAY[]::text[])) x) s
  WHERE s.w <> '';
  v_first := coalesce(v_patterns[1], '%');
  IF v_patterns IS NULL AND (p_lat IS NULL OR p_lng IS NULL OR p_radius_m IS NULL) THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH matched AS (
    SELECT g.*,
      CASE WHEN p_lat IS NULL OR p_lng IS NULL OR g.lat IS NULL OR g.lng IS NULL THEN NULL ELSE
        round(6371000 * 2 * asin(sqrt(
          power(sin(radians(g.lat - p_lat) / 2), 2)
          + cos(radians(p_lat)) * cos(radians(g.lat)) * power(sin(radians(g.lng - p_lng) / 2), 2)
        )))::integer
      END AS meters,
      g.stage NOT IN ('nuevo', 'sin_contacto') AS was_contacted
    FROM public.growth_leads g
    WHERE g.workspace_id = p_workspace_id
      AND g.search_text LIKE v_first
      AND (v_patterns IS NULL OR g.search_text LIKE ALL (v_patterns))
      AND (p_radius_m IS NULL OR (g.lat BETWEEN p_lat - v_box AND p_lat + v_box AND g.lng BETWEEN p_lng - v_box * 1.1 AND p_lng + v_box * 1.1))
      AND NOT (g.stage = 'descartado' AND g.drop_reason IS NOT DISTINCT FROM 'cerrado')
      -- Looking around only offers businesses still worth a visit; a search by name finds the rest too.
      AND (v_patterns IS NOT NULL OR g.stage NOT IN ('registrado', 'descartado'))
      AND (v_role = 'coordinador' OR g.owner_user_id = p_actor_id
           OR (g.owner_user_id IS NULL AND public.growth_in_zones(g.municipio, g.colonia, v_zones)))
  ), counted AS (
    SELECT m.*, count(*) OVER () AS all_rows, count(*) FILTER (WHERE m.was_contacted) OVER () AS contacted_rows
    FROM matched m
    WHERE p_radius_m IS NULL OR m.meters <= p_radius_m
  )
  SELECT c.id, c.business_name, c.giro, c.municipio, c.colonia, c.address, c.reference, c.lat, c.lng, c.phone_e164, c.phone_status,
         c.stage, c.last_whatsapp_at, c.appointment_at, c.meters, c.all_rows, c.contacted_rows
  FROM counted c
  WHERE p_contacted IS NULL OR c.was_contacted = p_contacted
  ORDER BY c.meters NULLS LAST, c.was_contacted DESC, c.business_name
  LIMIT greatest(1, least(p_limit, 50));
END;
$function$;

-- 2. The page each message leads to -------------------------------------------------------------------------------

ALTER TABLE public.growth_templates
  ADD COLUMN page text CHECK (page IN ('anuncios', 'tienda', 'visita', 'guardar'));

ALTER TABLE public.growth_templates DROP CONSTRAINT growth_templates_step_check;
ALTER TABLE public.growth_templates ADD CONSTRAINT growth_templates_step_check CHECK (step IN (
  'm1', 'seguimiento', 'si', 'vio_tienda', 'objecion_costo', 'objecion_tiempo', 'objecion_duda', 'objecion_whatsapp',
  'visita_confirmar', 'cita_recordatorio', 'post_visita', 'ultimo', 'activacion_tienda', 'activacion_mp', 'activacion_venta',
  'mandar_anuncios', 'mandar_tienda', 'mandar_visita', 'mandar_guardar', 'd0', 'd3', 'd7'));

-- 3. Visits: each person's hours, and the prospect books one --------------------------------------------------------

ALTER TABLE public.growth_members
  ADD COLUMN visit_hours jsonb CHECK (visit_hours IS NULL OR jsonb_typeof(visit_hours) = 'object');

-- The prospect picks a free slot from its own link. The app checks the slot is inside the person's hours;
-- here two businesses can never end up with the same one.
CREATE OR REPLACE FUNCTION public.growth_book_visit(
  p_token_hash text,
  p_at timestamptz,
  p_minutes integer,
  p_host uuid DEFAULT NULL,
  p_place jsonb DEFAULT '{}'::jsonb
)
 RETURNS public.growth_leads
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_link public.growth_lead_links;
  v_lead public.growth_leads;
  v_before public.growth_leads;
  v_host uuid;
  v_lat double precision := (nullif(p_place->>'lat', ''))::double precision;
  v_lng double precision := (nullif(p_place->>'lng', ''))::double precision;
  v_moved boolean := v_lat IS NOT NULL AND v_lng IS NOT NULL;
  v_address text := nullif(left(btrim(coalesce(p_place->>'address', '')), 160), '');
  v_reference text := nullif(left(btrim(coalesce(p_place->>'reference', '')), 160), '');
  v_contact text := nullif(left(btrim(coalesce(p_place->>'contact_name', '')), 80), '');
BEGIN
  SELECT * INTO v_link FROM public.growth_lead_links l
  WHERE l.token_hash = p_token_hash AND l.purpose = 'para' AND l.revoked_at IS NULL AND l.expires_at > now();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'LEAD_NOT_FOUND';
  END IF;
  SELECT * INTO v_before FROM public.growth_leads WHERE id = v_link.lead_id FOR UPDATE;
  IF v_before.stage IN ('registrado', 'descartado') THEN
    RAISE EXCEPTION 'VISIT_CLOSED';
  END IF;
  IF p_at IS NULL OR p_at <= now() OR p_minutes IS NULL OR p_minutes NOT BETWEEN 15 AND 240 THEN
    RAISE EXCEPTION 'SLOT_TAKEN';
  END IF;

  v_host := coalesce(v_before.owner_user_id, p_host);
  PERFORM pg_advisory_xact_lock(hashtext('growth_visit:' || v_before.workspace_id || ':' || coalesce(v_host::text, '')));
  IF EXISTS (
    SELECT 1 FROM public.growth_leads g
    WHERE g.workspace_id = v_before.workspace_id AND g.id <> v_before.id AND g.stage = 'cita'
      AND g.owner_user_id IS NOT DISTINCT FROM v_host
      AND g.appointment_at > p_at - make_interval(mins => p_minutes)
      AND g.appointment_at < p_at + make_interval(mins => p_minutes)
  ) THEN
    RAISE EXCEPTION 'SLOT_TAKEN';
  END IF;

  UPDATE public.growth_leads g SET
    stage = 'cita',
    appointment_at = p_at,
    snoozed_until = NULL,
    reserved_until = NULL,
    reserved_kind = NULL,
    owner_user_id = v_host,
    owned_at = CASE WHEN g.owner_user_id IS NULL AND v_host IS NOT NULL THEN now() ELSE g.owned_at END,
    address = coalesce(v_address, g.address),
    lat = CASE WHEN v_moved THEN v_lat ELSE g.lat END,
    lng = CASE WHEN v_moved THEN v_lng ELSE g.lng END,
    reference = coalesce(v_reference, g.reference),
    contact_name = coalesce(v_contact, g.contact_name),
    place_fixed_at = CASE WHEN v_moved OR (v_address IS NOT NULL AND v_address IS DISTINCT FROM g.address) THEN now() ELSE g.place_fixed_at END,
    last_activity_at = now(),
    updated_at = now()
  WHERE g.id = v_before.id;
  UPDATE public.growth_leads g SET next_channel = public.growth_next_channel(g) WHERE g.id = v_before.id RETURNING * INTO v_lead;

  INSERT INTO public.growth_lead_events (lead_id, type, channel, actor, template_id, payload)
  VALUES (v_lead.id, CASE WHEN v_before.stage = 'cita' THEN 'visit_rescheduled' ELSE 'visit_scheduled' END, v_link.channel, 'prospect', v_link.template_id,
          jsonb_strip_nulls(jsonb_build_object('at', p_at, 'previous', CASE WHEN v_before.stage = 'cita' THEN v_before.appointment_at END,
            'reference', v_reference, 'contact_name', v_contact, 'moved', CASE WHEN v_moved THEN true END)));
  RETURN v_lead;
END;
$function$;

-- 4. Existing functions that learn the new columns and events --------------------------------------------------------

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
                     'ad_edited', 'ads_downloaded', 'ads_shared', 'zone_opened', 'signup_started',
                     'para_page', 'store_edited', 'store_order') THEN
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
  IF p_event IN ('para_viewed', 'claim_clicked', 'visit_requested', 'ad_edited', 'ads_downloaded', 'ads_shared', 'signup_started',
                 'store_edited', 'store_order')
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
  -- A business found on the street can be added with only where it is.
  IF v_phone IS NULL AND v_email IS NULL AND (nullif(p_row->>'lat', '') IS NULL OR nullif(p_row->>'lng', '') IS NULL) THEN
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

  SELECT * INTO v_owner FROM public.growth_contact_owner(p_workspace_id, v_phone, v_email)
  WHERE v_phone IS NOT NULL OR v_email IS NOT NULL;
  IF FOUND THEN
    RETURN jsonb_build_object('status', 'conflict', 'lead_id', v_owner.lead_id, 'owner_name', v_owner.owner_name,
      'stage', v_owner.stage, 'since', v_owner.since, 'suppressed', v_owner.suppressed);
  END IF;
  IF public.growth_is_suppressed(v_phone, v_email, p_workspace_id) THEN
    RETURN jsonb_build_object('status', 'suppressed');
  END IF;

  INSERT INTO public.growth_leads (
    workspace_id, business_name, giro, catalog_template_key, municipio, colonia, address,
    lat, lng, place_fixed_at, phone_e164, email, source, source_detail, owner_user_id, owned_at, last_activity_at
  ) VALUES (
    p_workspace_id, v_name, btrim(p_row->>'giro'), nullif(btrim(coalesce(p_row->>'giro', '')), ''),
    btrim(p_row->>'municipio'), nullif(btrim(coalesce(p_row->>'colonia', '')), ''), nullif(btrim(coalesce(p_row->>'address', '')), ''),
    (nullif(p_row->>'lat', ''))::double precision, (nullif(p_row->>'lng', ''))::double precision,
    CASE WHEN nullif(p_row->>'lat', '') IS NOT NULL THEN now() END,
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
    AND NOT (g.stage = 'descartado' AND g.drop_reason IS NOT DISTINCT FROM 'cerrado')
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
      address = CASE WHEN g.place_fixed_at IS NULL THEN EXCLUDED.address ELSE g.address END,
      postal_code = EXCLUDED.postal_code,
      lat = CASE WHEN g.place_fixed_at IS NULL THEN EXCLUDED.lat ELSE g.lat END,
      lng = CASE WHEN g.place_fixed_at IS NULL THEN EXCLUDED.lng ELSE g.lng END,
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
  UPDATE public.growth_leads g SET ad_edits = '{}'::jsonb, store_prefs = '{}'::jsonb, contact_name = NULL, reference = NULL, updated_at = now() WHERE g.id = v_lead.id;
  UPDATE public.growth_lead_links l SET revoked_at = now() WHERE l.lead_id = v_lead.id AND l.revoked_at IS NULL;

  RETURN QUERY SELECT v_lead.id, v_lead.business_name, v_lead.municipio, v_lead.workspace_id, v_lead.owner_user_id;
END;
$function$;

DROP FUNCTION public.growth_save_template_version(text, text, text, text, text, text, uuid, uuid);
CREATE OR REPLACE FUNCTION public.growth_save_template_version(p_channel text, p_giro text, p_step text, p_variant text, p_subject text, p_body text, p_created_by uuid, p_workspace_id uuid DEFAULT '00000000-0000-4000-8000-000000000001'::uuid, p_page text DEFAULT NULL::text)
 RETURNS growth_templates
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_next integer;
  v_row public.growth_templates;
  v_page text := p_page;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('growth_template:' || p_workspace_id || ':' || p_channel || ':' || coalesce(p_giro, '') || ':' || p_step || ':' || p_variant));

  SELECT coalesce(max(t.version), 0) + 1 INTO v_next
  FROM public.growth_templates t
  WHERE t.workspace_id = p_workspace_id AND t.channel = p_channel AND coalesce(t.giro, '') = coalesce(p_giro, '')
    AND t.step = p_step AND t.variant = p_variant;

  -- Saving only the text keeps the page the message already led to.
  IF v_page IS NULL THEN
    SELECT t.page INTO v_page FROM public.growth_templates t
    WHERE t.workspace_id = p_workspace_id AND t.channel = p_channel AND coalesce(t.giro, '') = coalesce(p_giro, '')
      AND t.step = p_step AND t.variant = p_variant AND t.status <> 'archived';
  END IF;

  UPDATE public.growth_templates t SET status = 'archived'
  WHERE t.workspace_id = p_workspace_id AND t.channel = p_channel AND coalesce(t.giro, '') = coalesce(p_giro, '')
    AND t.step = p_step AND t.variant = p_variant AND t.status <> 'archived';

  INSERT INTO public.growth_templates (workspace_id, channel, giro, step, variant, version, subject, body, page, status, created_by)
  VALUES (p_workspace_id, p_channel, nullif(p_giro, ''), p_step, p_variant, v_next, nullif(p_subject, ''), p_body, v_page, 'active', p_created_by)
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$function$;

-- 5. Only the app's service role runs these -------------------------------------------------------------------------

DO $$
DECLARE
  v_fn regprocedure;
BEGIN
  FOR v_fn IN
    SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('growth_search_leads', 'growth_book_visit', 'growth_save_template_version')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', v_fn);
  END LOOP;
END $$;

-- 6. Tlaco's messages, each written for the page it opens --------------------------------------------------------------

SELECT count(public.growth_save_template_version('whatsapp', NULL, m.step, 'A', NULL, m.body, NULL, '00000000-0000-4000-8000-000000000001', m.page))
FROM (VALUES
  ('vio_tienda', 'tienda', E'{saludo}. Con los mismos productos de sus anuncios le armé la tienda de {negocio}. Toque uno y vea cómo le llegaría el pedido:\n{link}\n\n¿Le quitaría o le pondría algo?\n\n{firma}'),
  ('si', 'tienda', E'¡Gracias por contestar! También le armé la tienda de {negocio}, para que la pruebe como si fuera su cliente:\n{link}\n\n{pregunta_precio} Se lo dejo con su precio.\n\n{firma}'),
  ('objecion_whatsapp', 'tienda', E'{saludo}. Puede seguir vendiendo por WhatsApp igual que hoy. La diferencia es que su cliente elige, pone su nombre, su dirección y cómo paga, y a usted le llega completo.\n\nHaga una prueba con {negocio}:\n{link}\n\n{firma}'),
  ('objecion_tiempo', 'visita', E'{saludo}. Entiendo que ahorita no tiene tiempo. Paso a su local y se la dejo funcionando en 15 minutos, sin costo.\n\nElija el día y la hora que le acomoden:\n{link}\n\n{firma}'),
  ('objecion_costo', 'guardar', E'{saludo}. Empezar no cuesta y no pide tarjeta. Tlaco no cobra comisión por lo que usted venda; si un cliente le paga con tarjeta, Mercado Pago cobra la suya por ese pago.\n\nAquí guarda su tienda a su nombre:\n{link}\n\n{firma}'),
  ('post_visita', 'guardar', E'{saludo}. Gracias por recibirme. Su tienda quedó como la vimos; solo falta guardarla con su correo y una contraseña:\n{link}\n\nCualquier duda, aquí estoy.\n\n{firma}'),
  ('ultimo', 'visita', E'{saludo}. Ando por {colonia} esta semana. Si gusta, elija el día y la hora y paso a dejarle sus anuncios y su tienda funcionando. Son 15 minutos y no cuesta:\n{link}\n\nSi no le interesa, me dice y no le vuelvo a escribir.\n\n{firma}'),
  ('mandar_anuncios', 'anuncios', E'{saludo}. Aquí están los 4 anuncios de {negocio} para su Estado. Les pone su precio y los descarga, sin registrarse:\n{link}\n\n{firma}'),
  ('mandar_tienda', 'tienda', E'{saludo}. Le armé la tienda de {negocio}. Haga un pedido como si fuera su cliente y vea cómo le llega a usted:\n{link}\n\n{firma}'),
  ('mandar_visita', 'visita', E'{saludo}. Puedo pasar a {negocio} y dejarle su tienda funcionando en 15 minutos, sin costo. Elija el día y la hora:\n{link}\n\n{firma}'),
  ('mandar_guardar', 'guardar', E'{saludo}. La tienda de {negocio} ya está armada. Solo falta guardarla a su nombre, con su correo y una contraseña. No cuesta y no pide tarjeta:\n{link}\n\n{firma}')
) AS m(step, page, body);
