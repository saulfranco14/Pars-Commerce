-- Reverts 20261207000001_delivery_counter.sql: seals, counter times, the photo of
-- the day and the rejection pause go away; shifts and answers work as in 20261205000001.
BEGIN;

DROP FUNCTION IF EXISTS public.delivery_open_shift(uuid, uuid, text, numeric, uuid, text);
CREATE OR REPLACE FUNCTION public.delivery_open_shift(p_courier_id uuid, p_zone_id uuid, p_window_key text, p_float numeric, p_actor_id uuid)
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
  BEGIN
    INSERT INTO delivery_shifts (courier_id, zone_id, window_key, opened_by) VALUES (p_courier_id, p_zone_id, p_window_key, p_actor_id) RETURNING id INTO v_shift_id;
  EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'DELIVERY_SHIFT_OPEN';
  END;
  IF p_float > 0 THEN
    INSERT INTO delivery_cash_entries (shift_id, kind, amount, created_by) VALUES (v_shift_id, 'fondo', p_float, p_actor_id);
  END IF;
  RETURN v_shift_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.delivery_courier_answer(p_request_id uuid, p_courier_id uuid, p_accepts boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_request.courier_id IS DISTINCT FROM p_courier_id THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_request.status <> 'comprando' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF p_accepts THEN
    UPDATE delivery_requests SET accepted_at = coalesce(accepted_at, now()), updated_at = now() WHERE id = p_request_id;
    PERFORM delivery_log(p_request_id, 'repartidor_acepto', 'repartidor', p_courier_id);
    RETURN 'comprando';
  END IF;
  IF EXISTS (SELECT 1 FROM delivery_stops WHERE request_id = p_request_id AND status = 'comprado') THEN RAISE EXCEPTION 'DELIVERY_ALREADY_BOUGHT'; END IF;
  UPDATE delivery_requests SET courier_id = NULL, shift_id = NULL, accepted_at = NULL, status = 'confirmado', updated_at = now() WHERE id = p_request_id;
  PERFORM delivery_log(p_request_id, 'repartidor_rechazo', 'repartidor', p_courier_id);
  RETURN 'confirmado';
END;
$$;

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
  SELECT * INTO v_shift FROM delivery_shifts WHERE courier_id = p_courier_id AND closed_at IS NULL;
  IF NOT FOUND OR v_shift.zone_id <> v_request.zone_id THEN RAISE EXCEPTION 'DELIVERY_NO_SHIFT'; END IF;
  SELECT * INTO v_zone FROM delivery_zones WHERE id = v_request.zone_id;
  IF NOT delivery_vehicle_allowed(v_zone.windows, v_courier.vehicle, now()) THEN RAISE EXCEPTION 'DELIVERY_VEHICLE_HOURS'; END IF;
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
  SET courier_id = p_courier_id, shift_id = v_shift.id, accepted_at = NULL, status = CASE WHEN status = 'confirmado' THEN 'comprando' ELSE status END, updated_at = now()
  WHERE id = p_request_id;
  PERFORM delivery_log(p_request_id, 'asignado', CASE WHEN p_actor_id IS NULL THEN 'repartidor' ELSE 'tlaco' END, coalesce(p_actor_id, p_courier_id), jsonb_build_object('courier_id', p_courier_id));
END;
$$;

DROP FUNCTION IF EXISTS public.delivery_set_tip(uuid, uuid, numeric);
DROP FUNCTION IF EXISTS public.delivery_courier_resume(uuid);
DROP FUNCTION IF EXISTS public.delivery_stop_arrived(uuid, uuid);
DROP FUNCTION IF EXISTS public.delivery_supply_paid(text, boolean);
DROP FUNCTION IF EXISTS public.delivery_supply_ready(text);
DROP FUNCTION IF EXISTS public.delivery_stop_unsealed(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.delivery_seal_stop(uuid, uuid, text, text, double precision, double precision);
DROP FUNCTION IF EXISTS public.delivery_give_seal_roll(uuid, text, integer, integer, uuid);
DROP FUNCTION IF EXISTS public.delivery_seals_left(uuid);
DROP FUNCTION IF EXISTS public.delivery_min_seals();

DROP TABLE IF EXISTS public.delivery_stop_seals;
DROP TABLE IF EXISTS public.delivery_seal_rolls;

ALTER TABLE public.delivery_zones DROP COLUMN IF EXISTS seals_required;
ALTER TABLE public.delivery_saved_list_items
  DROP COLUMN IF EXISTS unit_price,
  DROP COLUMN IF EXISTS note,
  DROP COLUMN IF EXISTS specs,
  DROP COLUMN IF EXISTS money,
  DROP COLUMN IF EXISTS grams;
ALTER TABLE public.delivery_couriers DROP COLUMN IF EXISTS paused_at, DROP COLUMN IF EXISTS rejections_in_row;
ALTER TABLE public.delivery_shifts DROP COLUMN IF EXISTS selfie_path;
ALTER TABLE public.delivery_stops
  DROP COLUMN IF EXISTS unsealed_photo_path,
  DROP COLUMN IF EXISTS business_paid_at,
  DROP COLUMN IF EXISTS arrived_at,
  DROP COLUMN IF EXISTS ready_at;

REVOKE ALL ON FUNCTION public.delivery_open_shift(uuid, uuid, text, numeric, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delivery_open_shift(uuid, uuid, text, numeric, uuid) TO service_role;

COMMIT;
