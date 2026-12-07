-- =============================================================================
-- TLACO A DOMICILIO: at the counter and at the door.
--   * the business says «Listo» and confirms it was paid; the courier says «Llegué»
--   * Tlaco's numbered VOID seals: rolls per courier, one folio per bag, used once,
--     by the roll's owner and next to the business. Fewer than 10 left: no shift
--   * a photo of the day opens the shift
--   * three rejections in a row pause the courier, with no penalty
-- Reverse: supabase/snippets/delivery_counter_rollback.sql
-- =============================================================================

-- ── 1. Columns ──────────────────────────────────────────────────────────────
ALTER TABLE public.delivery_stops
  ADD COLUMN ready_at timestamptz,
  ADD COLUMN arrived_at timestamptz,
  ADD COLUMN business_paid_at timestamptz,
  -- The bag went stapled with its ticket because the roll ran out.
  ADD COLUMN unsealed_photo_path text;

ALTER TABLE public.delivery_shifts ADD COLUMN selfie_path text;

ALTER TABLE public.delivery_couriers
  ADD COLUMN rejections_in_row integer NOT NULL DEFAULT 0 CHECK (rejections_in_row >= 0),
  ADD COLUMN paused_at timestamptz;

ALTER TABLE public.delivery_zones ADD COLUMN seals_required boolean NOT NULL DEFAULT true;

-- «Lo de siempre» asks again for the same weight, choices and note.
ALTER TABLE public.delivery_saved_list_items
  ADD COLUMN grams integer CHECK (grams IS NULL OR grams BETWEEN 50 AND 20000),
  ADD COLUMN money numeric(10,2) CHECK (money IS NULL OR (money > 0 AND grams IS NOT NULL)),
  ADD COLUMN specs jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(specs) = 'array'),
  ADD COLUMN note text CHECK (note IS NULL OR char_length(note) <= 200),
  ADD COLUMN unit_price numeric(10,2) CHECK (unit_price IS NULL OR unit_price >= 0);

-- ── 2. Seals ────────────────────────────────────────────────────────────────
CREATE TABLE public.delivery_seal_rolls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  courier_id uuid NOT NULL REFERENCES public.delivery_couriers(user_id) ON DELETE RESTRICT,
  prefix text NOT NULL CHECK (prefix ~ '^[A-Z]{1,2}$'),
  first_number integer NOT NULL CHECK (first_number BETWEEN 1 AND 999999),
  last_number integer NOT NULL CHECK (last_number BETWEEN 1 AND 999999),
  given_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (last_number >= first_number AND last_number - first_number < 1000)
);
CREATE INDEX delivery_seal_rolls_courier_idx ON public.delivery_seal_rolls (courier_id);

CREATE TABLE public.delivery_stop_seals (
  folio text PRIMARY KEY CHECK (folio ~ '^[A-Z]{1,2}-[0-9]{1,6}$'),
  roll_id uuid NOT NULL REFERENCES public.delivery_seal_rolls(id) ON DELETE RESTRICT,
  stop_id uuid NOT NULL REFERENCES public.delivery_stops(id) ON DELETE CASCADE,
  photo_path text NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX delivery_stop_seals_stop_idx ON public.delivery_stop_seals (stop_id);
CREATE INDEX delivery_stop_seals_roll_idx ON public.delivery_stop_seals (roll_id);

-- Seals at or above this many let a shift open.
CREATE FUNCTION public.delivery_min_seals()
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$ SELECT 10 $$;

CREATE FUNCTION public.delivery_seals_left(p_courier_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (coalesce(sum(r.last_number - r.first_number + 1), 0)
    - (SELECT count(*) FROM delivery_stop_seals s JOIN delivery_seal_rolls x ON x.id = s.roll_id WHERE x.courier_id = p_courier_id))::integer
  FROM delivery_seal_rolls r WHERE r.courier_id = p_courier_id;
$$;

CREATE FUNCTION public.delivery_give_seal_roll(p_courier_id uuid, p_prefix text, p_first integer, p_last integer, p_actor_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  PERFORM 1 FROM delivery_couriers WHERE user_id = p_courier_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  -- A folio is printed once: two rolls never share a number.
  PERFORM pg_advisory_xact_lock(hashtext('delivery_seal_rolls:' || upper(p_prefix)));
  IF EXISTS (
    SELECT 1 FROM delivery_seal_rolls
    WHERE prefix = upper(p_prefix) AND int4range(first_number, last_number, '[]') && int4range(p_first, p_last, '[]')
  ) THEN RAISE EXCEPTION 'DELIVERY_SEALS_OVERLAP'; END IF;
  INSERT INTO delivery_seal_rolls (courier_id, prefix, first_number, last_number, given_by)
  VALUES (p_courier_id, upper(p_prefix), p_first, p_last, p_actor_id) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- The courier seals a bag in front of the business: a folio of their own roll, once, near the counter.
CREATE FUNCTION public.delivery_seal_stop(p_stop_id uuid, p_courier_id uuid, p_folio text, p_photo_path text, p_lat double precision, p_lng double precision)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_stop delivery_stops;
  v_business delivery_businesses;
  v_prefix text := split_part(upper(btrim(p_folio)), '-', 1);
  v_number integer;
  v_roll_id uuid;
  v_metres double precision;
BEGIN
  IF upper(btrim(coalesce(p_folio, ''))) !~ '^[A-Z]{1,2}-[0-9]{1,6}$' THEN RAISE EXCEPTION 'DELIVERY_SEAL_INVALID'; END IF;
  v_number := split_part(upper(btrim(p_folio)), '-', 2)::integer;
  SELECT r.* INTO v_request FROM delivery_requests r JOIN delivery_stops s ON s.request_id = r.id WHERE s.id = p_stop_id FOR UPDATE OF r;
  IF NOT FOUND OR v_request.courier_id IS DISTINCT FROM p_courier_id THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  SELECT * INTO v_stop FROM delivery_stops WHERE id = p_stop_id;
  IF v_request.status NOT IN ('comprando', 'en_camino') OR v_stop.status NOT IN ('pendiente', 'aceptado', 'comprado') THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF nullif(btrim(coalesce(p_photo_path, '')), '') IS NULL THEN RAISE EXCEPTION 'DELIVERY_PHOTO_REQUIRED'; END IF;

  SELECT id INTO v_roll_id FROM delivery_seal_rolls
  WHERE courier_id = p_courier_id AND prefix = v_prefix AND v_number BETWEEN first_number AND last_number;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_SEAL_NOT_YOURS'; END IF;

  SELECT * INTO v_business FROM delivery_businesses WHERE tenant_id = v_stop.tenant_id;
  -- Equirectangular distance: enough to tell the counter from somewhere else.
  v_metres := 6371000 * sqrt(power(radians(p_lat - v_business.lat), 2) + power(radians(p_lng - v_business.lng) * cos(radians(v_business.lat)), 2));
  IF v_metres > 250 THEN RAISE EXCEPTION 'DELIVERY_SEAL_FAR'; END IF;

  BEGIN
    INSERT INTO delivery_stop_seals (folio, roll_id, stop_id, photo_path, lat, lng)
    VALUES (v_prefix || '-' || v_number, v_roll_id, p_stop_id, p_photo_path, p_lat, p_lng);
  EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'DELIVERY_SEAL_USED';
  END;
  PERFORM delivery_log(v_request.id, 'sellado', 'repartidor', p_courier_id, jsonb_build_object('stop_id', p_stop_id, 'folio', v_prefix || '-' || v_number));
  RETURN delivery_seals_left(p_courier_id);
END;
$$;

-- No seals left: the bag goes stapled with its ticket and a photo, and the neighbor is told.
CREATE FUNCTION public.delivery_stop_unsealed(p_stop_id uuid, p_courier_id uuid, p_photo_path text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
BEGIN
  SELECT r.* INTO v_request FROM delivery_requests r JOIN delivery_stops s ON s.request_id = r.id WHERE s.id = p_stop_id FOR UPDATE OF r;
  IF NOT FOUND OR v_request.courier_id IS DISTINCT FROM p_courier_id THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF nullif(btrim(coalesce(p_photo_path, '')), '') IS NULL THEN RAISE EXCEPTION 'DELIVERY_PHOTO_REQUIRED'; END IF;
  IF delivery_seals_left(p_courier_id) > 0 THEN RAISE EXCEPTION 'DELIVERY_SEALS_LEFT'; END IF;
  UPDATE delivery_stops SET unsealed_photo_path = p_photo_path WHERE id = p_stop_id;
  PERFORM delivery_log(v_request.id, 'sin_sello', 'repartidor', p_courier_id, jsonb_build_object('stop_id', p_stop_id));
END;
$$;

-- ── 3. At the counter ───────────────────────────────────────────────────────
-- «Listo» from the business link: it also says yes when it had not answered.
CREATE FUNCTION public.delivery_supply_ready(p_supply_token text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stop delivery_stops;
BEGIN
  SELECT * INTO v_stop FROM delivery_stops WHERE supply_token = p_supply_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_stop.status = 'pendiente' THEN PERFORM delivery_supply_answer(p_supply_token, true); END IF;
  UPDATE delivery_stops SET ready_at = coalesce(ready_at, now()) WHERE id = v_stop.id AND status IN ('pendiente', 'aceptado');
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  PERFORM delivery_log(v_stop.request_id, 'listo', 'negocio', NULL, jsonb_build_object('stop_id', v_stop.id));
END;
$$;

-- «Recibí» or «No recibí» once the courier paid; a «No recibí» goes to Tlaco.
CREATE FUNCTION public.delivery_supply_paid(p_supply_token text, p_received boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stop delivery_stops;
BEGIN
  SELECT * INTO v_stop FROM delivery_stops WHERE supply_token = p_supply_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_stop.status <> 'comprado' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF p_received THEN
    UPDATE delivery_stops SET business_paid_at = coalesce(business_paid_at, now()) WHERE id = v_stop.id;
  END IF;
  PERFORM delivery_log(v_stop.request_id, CASE WHEN p_received THEN 'negocio_cobro' ELSE 'negocio_no_recibio' END, 'negocio', NULL, jsonb_build_object('stop_id', v_stop.id));
END;
$$;

CREATE FUNCTION public.delivery_stop_arrived(p_stop_id uuid, p_courier_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
BEGIN
  SELECT r.* INTO v_request FROM delivery_requests r JOIN delivery_stops s ON s.request_id = r.id WHERE s.id = p_stop_id;
  IF NOT FOUND OR v_request.courier_id IS DISTINCT FROM p_courier_id THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_request.status <> 'comprando' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  UPDATE delivery_stops SET arrived_at = coalesce(arrived_at, now()) WHERE id = p_stop_id AND status IN ('pendiente', 'aceptado');
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  PERFORM delivery_log(v_request.id, 'llego_negocio', 'repartidor', p_courier_id, jsonb_build_object('stop_id', p_stop_id));
END;
$$;

-- The tip is said after the code, while the change is counted. It never enters the cash count.
CREATE FUNCTION public.delivery_set_tip(p_request_id uuid, p_courier_id uuid, p_tip numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_tip IS NULL OR p_tip < 0 OR p_tip > 1000 THEN RAISE EXCEPTION 'DELIVERY_TIP_INVALID'; END IF;
  UPDATE delivery_requests SET tip_amount = p_tip, updated_at = now()
  WHERE id = p_request_id AND courier_id = p_courier_id AND status = 'entregado'
    AND shift_id IN (SELECT id FROM delivery_shifts WHERE courier_id = p_courier_id AND closed_at IS NULL);
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  PERFORM delivery_log(p_request_id, 'propina', 'repartidor', p_courier_id, jsonb_build_object('tip', p_tip));
END;
$$;

-- ── 4. Shifts: a photo of the day and enough seals ──────────────────────────
DROP FUNCTION public.delivery_open_shift(uuid, uuid, text, numeric, uuid);
CREATE FUNCTION public.delivery_open_shift(p_courier_id uuid, p_zone_id uuid, p_window_key text, p_float numeric, p_actor_id uuid, p_selfie_path text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_courier delivery_couriers;
  v_zone delivery_zones;
  v_shift_id uuid;
BEGIN
  SELECT * INTO v_courier FROM delivery_couriers WHERE user_id = p_courier_id FOR UPDATE;
  IF NOT FOUND OR v_courier.status <> 'activo' THEN RAISE EXCEPTION 'DELIVERY_COURIER_INACTIVE'; END IF;
  SELECT * INTO v_zone FROM delivery_zones WHERE id = p_zone_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_ZONE_CLOSED'; END IF;
  IF v_courier.relation = 'externo' AND NOT v_zone.external_couriers_enabled THEN RAISE EXCEPTION 'DELIVERY_COURIER_INACTIVE'; END IF;
  IF NOT delivery_vehicle_allowed(v_zone.windows, v_courier.vehicle, now()) THEN RAISE EXCEPTION 'DELIVERY_VEHICLE_HOURS'; END IF;
  IF p_float < 0 OR p_float > least(v_courier.max_float, v_zone.max_float) THEN RAISE EXCEPTION 'DELIVERY_FLOAT_LIMIT'; END IF;
  -- Whoever opens their own shift shows their face; an operator opening it has seen them.
  IF p_actor_id = p_courier_id AND nullif(btrim(coalesce(p_selfie_path, '')), '') IS NULL THEN RAISE EXCEPTION 'DELIVERY_SELFIE_REQUIRED'; END IF;
  IF v_zone.seals_required AND delivery_seals_left(p_courier_id) < delivery_min_seals() THEN RAISE EXCEPTION 'DELIVERY_FEW_SEALS'; END IF;
  BEGIN
    INSERT INTO delivery_shifts (courier_id, zone_id, window_key, opened_by, selfie_path)
    VALUES (p_courier_id, p_zone_id, p_window_key, p_actor_id, nullif(btrim(coalesce(p_selfie_path, '')), '')) RETURNING id INTO v_shift_id;
  EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'DELIVERY_SHIFT_OPEN';
  END;
  IF p_float > 0 THEN
    INSERT INTO delivery_cash_entries (shift_id, kind, amount, created_by) VALUES (v_shift_id, 'fondo', p_float, p_actor_id);
  END IF;
  UPDATE delivery_couriers SET rejections_in_row = 0, paused_at = NULL, updated_at = now() WHERE user_id = p_courier_id;
  RETURN v_shift_id;
END;
$$;

-- ── 5. Rejections: three in a row pause, «Sigo» comes back ──────────────────
CREATE OR REPLACE FUNCTION public.delivery_courier_answer(p_request_id uuid, p_courier_id uuid, p_accepts boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_streak integer;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_request.courier_id IS DISTINCT FROM p_courier_id THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_request.status <> 'comprando' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF p_accepts THEN
    UPDATE delivery_requests SET accepted_at = coalesce(accepted_at, now()), updated_at = now() WHERE id = p_request_id;
    UPDATE delivery_couriers SET rejections_in_row = 0, updated_at = now() WHERE user_id = p_courier_id;
    PERFORM delivery_log(p_request_id, 'repartidor_acepto', 'repartidor', p_courier_id);
    RETURN 'comprando';
  END IF;
  IF v_request.accepted_at IS NOT NULL OR EXISTS (SELECT 1 FROM delivery_stops WHERE request_id = p_request_id AND status = 'comprado') THEN
    RAISE EXCEPTION 'DELIVERY_ALREADY_BOUGHT';
  END IF;
  UPDATE delivery_requests SET courier_id = NULL, shift_id = NULL, accepted_at = NULL, status = 'confirmado', updated_at = now() WHERE id = p_request_id;
  UPDATE delivery_couriers
  SET rejections_in_row = rejections_in_row + 1, paused_at = CASE WHEN rejections_in_row + 1 >= 3 THEN now() ELSE paused_at END, updated_at = now()
  WHERE user_id = p_courier_id
  RETURNING rejections_in_row INTO v_streak;
  PERFORM delivery_log(p_request_id, 'repartidor_rechazo', 'repartidor', p_courier_id, jsonb_build_object('in_row', v_streak));
  RETURN 'confirmado';
END;
$$;

CREATE FUNCTION public.delivery_courier_resume(p_courier_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE delivery_couriers SET rejections_in_row = 0, paused_at = NULL, updated_at = now() WHERE user_id = p_courier_id;
$$;

-- Same as before, and nobody paused or out of seals gets a new request.
CREATE OR REPLACE FUNCTION public.delivery_assign(p_request_id uuid, p_courier_id uuid, p_actor_id uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_courier delivery_couriers;
  v_shift delivery_shifts;
  v_to_buy numeric(10,2);
  v_committed numeric(10,2);
  v_zone delivery_zones;
  v_stops integer;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_request.mode <> 'domicilio' OR v_request.status NOT IN ('confirmado', 'comprando', 'en_camino') THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  -- Only an operator takes a request away from whoever has it.
  IF v_request.courier_id IS NOT NULL AND v_request.courier_id <> p_courier_id AND p_actor_id IS NULL THEN RAISE EXCEPTION 'DELIVERY_ALREADY_TAKEN'; END IF;
  SELECT * INTO v_courier FROM delivery_couriers WHERE user_id = p_courier_id FOR UPDATE;
  IF NOT FOUND OR v_courier.status <> 'activo' THEN RAISE EXCEPTION 'DELIVERY_COURIER_INACTIVE'; END IF;
  IF v_courier.paused_at IS NOT NULL AND v_request.courier_id IS DISTINCT FROM p_courier_id THEN RAISE EXCEPTION 'DELIVERY_COURIER_PAUSED'; END IF;
  SELECT * INTO v_shift FROM delivery_shifts WHERE courier_id = p_courier_id AND closed_at IS NULL;
  IF NOT FOUND OR v_shift.zone_id <> v_request.zone_id THEN RAISE EXCEPTION 'DELIVERY_NO_SHIFT'; END IF;
  SELECT * INTO v_zone FROM delivery_zones WHERE id = v_request.zone_id;
  IF NOT delivery_vehicle_allowed(v_zone.windows, v_courier.vehicle, now()) THEN RAISE EXCEPTION 'DELIVERY_VEHICLE_HOURS'; END IF;
  IF v_zone.seals_required AND v_request.courier_id IS DISTINCT FROM p_courier_id AND delivery_seals_left(p_courier_id) <= 0 THEN
    RAISE EXCEPTION 'DELIVERY_NO_SEALS';
  END IF;
  -- Businesses still to visit on this trip, this request included.
  SELECT count(*) INTO v_stops
  FROM delivery_stops s JOIN delivery_requests r ON r.id = s.request_id
  WHERE s.status IN ('pendiente', 'aceptado')
    AND (r.id = p_request_id OR (r.courier_id = p_courier_id AND r.status IN ('comprando', 'en_camino')));
  IF v_stops > coalesce((v_zone.trip_limits->v_courier.vehicle->>'stops')::integer, 0) THEN RAISE EXCEPTION 'DELIVERY_TRIP_FULL'; END IF;
  IF (SELECT count(*) FROM delivery_requests WHERE courier_id = p_courier_id AND status IN ('comprando', 'en_camino') AND id <> p_request_id) >= v_courier.max_active THEN
    RAISE EXCEPTION 'DELIVERY_COURIER_BUSY';
  END IF;

  SELECT coalesce(sum(s.estimate) FILTER (WHERE r.id = p_request_id), 0), coalesce(sum(s.estimate) FILTER (WHERE r.id <> p_request_id), 0)
  INTO v_to_buy, v_committed
  FROM delivery_stops s
  JOIN delivery_requests r ON r.id = s.request_id
  JOIN delivery_businesses b ON b.tenant_id = s.tenant_id
  WHERE s.status IN ('pendiente', 'aceptado') AND b.pay_method = 'efectivo'
    AND (r.id = p_request_id OR (r.courier_id = p_courier_id AND r.status IN ('comprando', 'en_camino')));
  IF delivery_cash_in_hand(v_shift.id) < v_to_buy + v_committed THEN RAISE EXCEPTION 'DELIVERY_FUND_SHORT'; END IF;

  UPDATE delivery_requests
  SET courier_id = p_courier_id, shift_id = v_shift.id,
      accepted_at = CASE WHEN courier_id = p_courier_id THEN accepted_at END,
      status = CASE WHEN status = 'confirmado' THEN 'comprando' ELSE status END, updated_at = now()
  WHERE id = p_request_id;
  PERFORM delivery_log(p_request_id, 'asignado', CASE WHEN p_actor_id IS NULL THEN 'repartidor' ELSE 'tlaco' END, coalesce(p_actor_id, p_courier_id), jsonb_build_object('courier_id', p_courier_id));
END;
$$;

-- ── 6. Service role only ────────────────────────────────────────────────────
ALTER TABLE public.delivery_seal_rolls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_stop_seals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.delivery_seal_rolls, public.delivery_stop_seals FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.delivery_seal_rolls, public.delivery_stop_seals TO service_role;

DO $$
DECLARE
  v_function record;
BEGIN
  FOR v_function IN SELECT oid::regprocedure AS signature FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname LIKE 'delivery\_%' LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_function.signature);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', v_function.signature);
  END LOOP;
END;
$$;
