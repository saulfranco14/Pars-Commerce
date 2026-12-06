-- Reverts 20261205000001_delivery_hours_loads.sql: puts back the functions of
-- 20261204000003, three businesses per list and the lunch and dinner windows.
BEGIN;

CREATE OR REPLACE FUNCTION public.delivery_place_request(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_key text := p->>'idempotency_key';
  v_phone text := p->>'contact_phone';
  v_mode text := coalesce(p->>'mode', 'domicilio');
  v_method text := coalesce(p->>'payment_method', 'efectivo');
  v_stops jsonb := coalesce(p->'stops', '[]'::jsonb);
  v_count integer := jsonb_array_length(coalesce(p->'stops', '[]'::jsonb));
  v_zone delivery_zones;
  v_request delivery_requests;
  v_trust text;
  v_goods numeric(10,2) := 0;
  v_stop jsonb;
  v_position integer := 0;
  v_stop_id uuid;
  v_estimate numeric(10,2);
  v_lines integer;
  v_fee numeric(8,2);
  v_status text;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE idempotency_key = v_key;
  IF FOUND THEN
    RETURN jsonb_build_object('id', v_request.id, 'number', v_request.number, 'public_token', v_request.public_token, 'status', v_request.status, 'repeated', true);
  END IF;

  IF v_count NOT BETWEEN 1 AND 3 THEN RAISE EXCEPTION 'DELIVERY_STOPS_LIMIT'; END IF;
  SELECT * INTO v_zone FROM delivery_zones WHERE id = (p->>'zone_id')::uuid FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_ZONE_CLOSED'; END IF;
  IF v_zone.status <> 'abierta' AND NOT (v_zone.status = 'pausada' AND v_mode = 'recoger') THEN RAISE EXCEPTION 'DELIVERY_ZONE_CLOSED'; END IF;
  IF v_mode = 'domicilio' AND NOT EXISTS (SELECT 1 FROM delivery_zone_cells WHERE cell = p->>'cell' AND zone_id = v_zone.id) THEN
    RAISE EXCEPTION 'DELIVERY_OUT_OF_ZONE';
  END IF;
  IF NOT (CASE v_method WHEN 'efectivo' THEN v_zone.cash_enabled WHEN 'transferencia' THEN v_zone.transfer_enabled WHEN 'tarjeta' THEN v_zone.card_enabled ELSE false END) THEN
    RAISE EXCEPTION 'DELIVERY_PAYMENT_OFF';
  END IF;

  INSERT INTO delivery_phones (phone_e164) VALUES (v_phone) ON CONFLICT (phone_e164) DO NOTHING;
  SELECT trust INTO v_trust FROM delivery_phones WHERE phone_e164 = v_phone FOR UPDATE;
  IF v_trust = 'bloqueado' THEN RAISE EXCEPTION 'DELIVERY_PHONE_BLOCKED'; END IF;

  -- The carts stay locked until the request exists.
  FOR v_stop IN SELECT value FROM jsonb_array_elements(v_stops) LOOP
    PERFORM 1 FROM public_carts WHERE id = (v_stop->>'cart_id')::uuid AND tenant_id = (v_stop->>'tenant_id')::uuid FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_CART_NOT_FOUND'; END IF;
    IF EXISTS (SELECT 1 FROM public_cart_plans WHERE cart_id = (v_stop->>'cart_id')::uuid) THEN RAISE EXCEPTION 'DELIVERY_CART_HAS_PLAN'; END IF;
    IF NOT EXISTS (
      SELECT 1 FROM delivery_businesses b JOIN tenants t ON t.id = b.tenant_id
      WHERE b.tenant_id = (v_stop->>'tenant_id')::uuid AND b.zone_id = v_zone.id AND b.status = 'publicado'
        AND t.public_store_enabled AND t.accepting_orders IS DISTINCT FROM false
    ) THEN RAISE EXCEPTION 'DELIVERY_BUSINESS_CLOSED'; END IF;
    SELECT coalesce(sum(c.quantity * c.price_snapshot), 0), count(*) INTO v_estimate, v_lines
    FROM public_cart_items c WHERE c.cart_id = (v_stop->>'cart_id')::uuid;
    IF v_lines = 0 THEN RAISE EXCEPTION 'DELIVERY_CART_EMPTY'; END IF;
    IF EXISTS (
      SELECT 1 FROM public_cart_items c JOIN products pr ON pr.id = c.product_id
      WHERE c.cart_id = (v_stop->>'cart_id')::uuid
        AND (pr.tenant_id <> (v_stop->>'tenant_id')::uuid OR pr.is_public IS DISTINCT FROM true OR pr.deleted_at IS NOT NULL)
    ) THEN RAISE EXCEPTION 'DELIVERY_PRODUCT_GONE'; END IF;
    v_goods := v_goods + v_estimate;
  END LOOP;

  v_fee := CASE WHEN v_mode = 'recoger' THEN 0 ELSE v_zone.fees[v_count] END;
  IF v_goods < v_zone.min_purchase THEN RAISE EXCEPTION USING MESSAGE = 'DELIVERY_MIN_PURCHASE', DETAIL = v_zone.min_purchase::text; END IF;
  IF v_mode = 'domicilio' AND v_goods > (CASE WHEN v_trust = 'confiable' THEN v_zone.order_cap ELSE v_zone.first_order_cap END) THEN
    RAISE EXCEPTION USING MESSAGE = 'DELIVERY_OVER_CAP', DETAIL = (CASE WHEN v_trust = 'confiable' THEN v_zone.order_cap ELSE v_zone.first_order_cap END)::text;
  END IF;
  IF v_method = 'efectivo' AND v_mode = 'domicilio' AND (p->>'cash_with') IS NOT NULL AND (p->>'cash_with')::numeric < v_goods + v_fee THEN
    RAISE EXCEPTION 'DELIVERY_CASH_SHORT';
  END IF;

  BEGIN
    INSERT INTO delivery_requests (public_token, delivery_code, idempotency_key, zone_id, customer_id, source, mode, contact_name, contact_phone,
      recipient_name, recipient_phone, address_text, address_reference, lat, lng, scheduled_for, goods_total, delivery_fee, courier_pay,
      tip_amount, payment_method, cash_with, created_by)
    VALUES (p->>'public_token', p->>'delivery_code', v_key, v_zone.id, nullif(p->>'customer_id', '')::uuid, coalesce(p->>'source', 'web'), v_mode,
      p->>'contact_name', v_phone, p->>'recipient_name', p->>'recipient_phone', p->>'address_text', p->>'address_reference',
      (p->>'lat')::double precision, (p->>'lng')::double precision, (p->>'scheduled_for')::timestamptz, v_goods, v_fee,
      CASE WHEN v_mode = 'recoger' THEN 0 ELSE v_zone.courier_pay[v_count] END,
      coalesce((p->>'tip_amount')::numeric, 0), v_method, (p->>'cash_with')::numeric, nullif(p->>'created_by', '')::uuid)
    RETURNING * INTO v_request;
  EXCEPTION WHEN unique_violation THEN
    -- A retry racing the first call returns that request; anything else is a second request in progress.
    SELECT * INTO v_request FROM delivery_requests WHERE idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object('id', v_request.id, 'number', v_request.number, 'public_token', v_request.public_token, 'status', v_request.status, 'repeated', true);
    END IF;
    RAISE EXCEPTION 'DELIVERY_ALREADY_ACTIVE';
  END;

  FOR v_stop IN SELECT value FROM jsonb_array_elements(v_stops) LOOP
    v_position := v_position + 1;
    INSERT INTO delivery_stops (request_id, tenant_id, position, supply_token, estimate)
    SELECT v_request.id, (v_stop->>'tenant_id')::uuid, v_position, v_stop->>'supply_token', sum(c.quantity * c.price_snapshot)
    FROM public_cart_items c WHERE c.cart_id = (v_stop->>'cart_id')::uuid
    RETURNING id INTO v_stop_id;

    INSERT INTO delivery_stop_items (stop_id, product_id, product_variant_id, name_snapshot, quantity, unit_price, list_unit_price, promotion_id, group_id, if_missing)
    SELECT v_stop_id, c.product_id, c.product_variant_id,
      pr.name || coalesce(', ' || (
        SELECT string_agg(ov.label, ' ' ORDER BY og.display_order)
        FROM product_variant_values vv
        JOIN product_option_values ov ON ov.id = vv.option_value_id
        JOIN product_option_groups og ON og.id = ov.option_group_id
        WHERE vv.variant_id = c.product_variant_id), ''),
      c.quantity, c.price_snapshot, c.list_unit_price, c.promotion_id, c.group_id,
      coalesce(v_stop->'if_missing'->>(c.id::text), 'llamar')
    FROM public_cart_items c JOIN products pr ON pr.id = c.product_id
    WHERE c.cart_id = (v_stop->>'cart_id')::uuid
    ORDER BY c.added_at;

    DELETE FROM public_cart_items WHERE cart_id = (v_stop->>'cart_id')::uuid;
  END LOOP;

  PERFORM delivery_log(v_request.id, 'pedido', CASE WHEN v_request.created_by IS NULL THEN 'vecino' ELSE 'tlaco' END, v_request.created_by,
    jsonb_build_object('total', v_request.total, 'stops', v_count));

  v_status := v_request.status;
  -- Someone who already received a request is not called again.
  IF v_trust = 'confiable' AND v_method = 'efectivo' THEN v_status := delivery_confirm(v_request.id); END IF;
  RETURN jsonb_build_object('id', v_request.id, 'number', v_request.number, 'public_token', v_request.public_token, 'status', v_status, 'repeated', false);
END;
$$;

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

DROP FUNCTION public.delivery_vehicle_allowed(jsonb, text, timestamptz);
DROP TABLE public.delivery_product_details;
DROP TABLE public.delivery_courier_hours;
ALTER TABLE public.delivery_stop_items DROP COLUMN grams, DROP COLUMN money, DROP COLUMN specs, DROP COLUMN note;
-- Lines of one product that only differed by weight or choices collapse into the oldest one.
DELETE FROM public.public_cart_items newer USING public.public_cart_items older
WHERE newer.cart_id = older.cart_id AND newer.product_id = older.product_id
  AND newer.product_variant_id IS NOT DISTINCT FROM older.product_variant_id AND newer.group_id IS NOT DISTINCT FROM older.group_id
  AND (newer.added_at, newer.id) > (older.added_at, older.id);
ALTER TABLE public.public_cart_items DROP CONSTRAINT public_cart_items_cart_product_variant_key;
ALTER TABLE public.public_cart_items DROP COLUMN grams, DROP COLUMN money, DROP COLUMN specs, DROP COLUMN note;
ALTER TABLE public.public_cart_items
  ADD CONSTRAINT public_cart_items_cart_product_variant_key
  UNIQUE NULLS NOT DISTINCT (cart_id, product_id, product_variant_id, group_id);
-- Requests that already have more than three stops keep them.
ALTER TABLE public.delivery_stops DROP CONSTRAINT delivery_stops_position_check;
ALTER TABLE public.delivery_stops ADD CONSTRAINT delivery_stops_position_check CHECK (position BETWEEN 1 AND 3) NOT VALID;
UPDATE public.delivery_zones SET windows = '[{"key":"comida","start":"12:30","end":"15:30"},{"key":"cena","start":"18:30","end":"21:00"}]'::jsonb WHERE windows = '[{"key":"temprano","start":"05:00","end":"08:00","vehicles":["bici","moto","auto"]},{"key":"dia","start":"08:00","end":"20:00","vehicles":["pie","bici","moto","auto"]},{"key":"noche","start":"20:00","end":"23:00","vehicles":["bici","moto","auto"]}]'::jsonb;
ALTER TABLE public.delivery_zones
  DROP COLUMN trip_limits,
  DROP COLUMN max_list_stops,
  ALTER COLUMN windows SET DEFAULT '[{"key":"comida","start":"12:30","end":"15:30"},{"key":"cena","start":"18:30","end":"21:00"}]'::jsonb;

COMMIT;
