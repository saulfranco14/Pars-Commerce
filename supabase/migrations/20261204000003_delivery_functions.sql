-- =============================================================================
-- TLACO A DOMICILIO: every change of state or money, each in one transaction.
--   place → confirm → assign → close_stop (one per business) → complete
--   cancel, mark_unreachable, retry; open_shift, close_shift
-- Errors are DELIVERY_* codes that the app turns into Spanish messages.
-- Reverse: supabase/snippets/delivery_functions_rollback.sql
-- =============================================================================

-- ── 1. Helpers ──────────────────────────────────────────────────────────────
CREATE FUNCTION public.delivery_log(p_request_id uuid, p_type text, p_actor_kind text, p_actor_id uuid DEFAULT NULL, p_payload jsonb DEFAULT '{}'::jsonb)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO delivery_events (request_id, type, actor_kind, actor_id, payload)
  VALUES (p_request_id, p_type, p_actor_kind, p_actor_id, coalesce(p_payload, '{}'::jsonb));
$$;

-- The neighbor allows up to 10% more than the price they saw.
CREATE FUNCTION public.delivery_price_limit(p_unit_price numeric)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$ SELECT round(p_unit_price * 1.10, 2) $$;

CREATE FUNCTION public.delivery_cash_in_hand(p_shift_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$ SELECT coalesce(sum(amount), 0)::numeric(10,2) FROM delivery_cash_entries WHERE shift_id = p_shift_id $$;

CREATE FUNCTION public.delivery_recalc(p_request_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE delivery_requests r
  SET goods_total = coalesce((
        SELECT sum(i.quantity * CASE i.status
          WHEN 'comprado' THEN i.final_unit_price
          WHEN 'pendiente' THEN coalesce(i.approved_unit_price, i.unit_price)
          ELSE 0 END)
        FROM delivery_stop_items i
        JOIN delivery_stops s ON s.id = i.stop_id
        WHERE s.request_id = r.id), 0),
      updated_at = now()
  WHERE r.id = p_request_id;
$$;

-- A business that sells nothing in this request: its order is cancelled and its items stop counting.
CREATE FUNCTION public.delivery_void_stop(p_stop_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stop delivery_stops;
BEGIN
  SELECT * INTO v_stop FROM delivery_stops WHERE id = p_stop_id FOR UPDATE;
  IF v_stop.status NOT IN ('pendiente', 'aceptado') THEN RETURN; END IF;
  -- The stop closes before its order so the orders trigger finds nothing left to do.
  UPDATE delivery_stops SET status = p_status, closed_at = now() WHERE id = p_stop_id;
  UPDATE delivery_stop_items SET status = CASE WHEN p_status = 'sin_producto' THEN 'falta' ELSE 'cancelado' END
  WHERE stop_id = p_stop_id AND status = 'pendiente';
  UPDATE orders SET status = 'cancelled', rejected_at = now(),
    rejection_reason = CASE WHEN p_status = 'sin_producto' THEN 'No había producto' ELSE 'El vecino canceló' END, updated_at = now()
  WHERE id = v_stop.order_id AND status NOT IN ('paid', 'cancelled');
END;
$$;

-- With every business settled the request moves on: to the door, or to cancelled when nothing was bought.
CREATE FUNCTION public.delivery_advance(p_request_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_bought integer;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM delivery_stops WHERE request_id = p_request_id AND status IN ('pendiente', 'aceptado')) THEN
    RETURN v_request.status;
  END IF;
  SELECT count(*) INTO v_bought FROM delivery_stops WHERE request_id = p_request_id AND status = 'comprado';
  IF v_bought = 0 THEN
    IF v_request.status <> 'cancelado' THEN
      UPDATE delivery_requests SET status = 'cancelado', closed_at = now(), updated_at = now() WHERE id = p_request_id;
      PERFORM delivery_log(p_request_id, 'sin_producto', 'sistema');
    END IF;
    RETURN 'cancelado';
  END IF;
  IF v_request.mode = 'recoger' THEN
    UPDATE delivery_requests SET status = 'entregado', delivered_at = now(), closed_at = now(), updated_at = now() WHERE id = p_request_id;
    PERFORM delivery_log(p_request_id, 'recogido', 'sistema');
    RETURN 'entregado';
  END IF;
  IF v_request.status = 'comprando' THEN
    UPDATE delivery_requests SET status = 'en_camino', on_the_way_at = now(), updated_at = now() WHERE id = p_request_id;
    PERFORM delivery_log(p_request_id, 'en_camino', 'sistema');
    RETURN 'en_camino';
  END IF;
  RETURN v_request.status;
END;
$$;

-- ── 2. Confirm: only now each business gets its order ───────────────────────
CREATE FUNCTION public.delivery_confirm(p_request_id uuid, p_actor_id uuid DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_stop record;
  v_item record;
  v_order_id uuid;
  v_order_item_id uuid;
  v_available integer;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_request.status <> 'por_confirmar' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF v_request.payment_method <> 'efectivo' AND v_request.payment_status <> 'pagado' THEN RAISE EXCEPTION 'DELIVERY_NOT_PAID'; END IF;

  FOR v_stop IN
    SELECT s.id, s.tenant_id, s.estimate, b.level, b.status AS business_status
    FROM delivery_stops s JOIN delivery_businesses b ON b.tenant_id = s.tenant_id
    WHERE s.request_id = p_request_id ORDER BY s.position
  LOOP
    IF v_stop.business_status <> 'publicado' THEN RAISE EXCEPTION 'DELIVERY_BUSINESS_CLOSED'; END IF;

    INSERT INTO orders (tenant_id, status, subtotal, discount, total, source, customer_name, payment_mode, payment_method,
      fulfillment_method, order_type, paid_total, balance_due, scheduled_for, work_metadata)
    VALUES (v_stop.tenant_id, CASE WHEN v_stop.level = 'tlaco' THEN 'pending_acceptance' ELSE 'assigned' END,
      v_stop.estimate, 0, v_stop.estimate, 'tlaco_domicilio',
      -- The business never gets the neighbor's phone or address.
      split_part(btrim(v_request.contact_name), ' ', 1) || ' · Pedido ' || v_request.number,
      'single', 'cash', 'pickup', 'takeaway', 0, v_stop.estimate, v_request.scheduled_for,
      jsonb_build_object('delivery_number', v_request.number, 'picked_up_by', CASE WHEN v_request.mode = 'recoger' THEN 'vecino' ELSE 'tlaco' END))
    RETURNING id INTO v_order_id;

    FOR v_item IN
      SELECT i.*, p.track_stock, p.type FROM delivery_stop_items i JOIN products p ON p.id = i.product_id WHERE i.stop_id = v_stop.id
    LOOP
      IF v_item.track_stock AND v_item.type = 'product' THEN
        IF v_item.product_variant_id IS NOT NULL THEN
          SELECT stock INTO v_available FROM product_variants WHERE id = v_item.product_variant_id;
        ELSE
          SELECT quantity INTO v_available FROM product_inventory WHERE product_id = v_item.product_id;
        END IF;
        IF coalesce(v_available, 0) < v_item.quantity THEN
          RAISE EXCEPTION USING MESSAGE = 'DELIVERY_OUT_OF_STOCK', DETAIL = v_item.name_snapshot;
        END IF;
      END IF;
      INSERT INTO order_items (order_id, product_id, quantity, unit_price, subtotal, promotion_id, list_unit_price, offer_group_id, product_variant_id)
      VALUES (v_order_id, v_item.product_id, v_item.quantity, v_item.unit_price, v_item.unit_price * v_item.quantity,
        v_item.promotion_id, v_item.list_unit_price, v_item.group_id, v_item.product_variant_id)
      RETURNING id INTO v_order_item_id;
      UPDATE delivery_stop_items SET order_item_id = v_order_item_id WHERE id = v_item.id;
    END LOOP;

    -- Nobody answers for a business that does not use a phone: the courier finds out at the counter.
    UPDATE delivery_stops SET order_id = v_order_id, status = CASE WHEN v_stop.level = 'acompanado' THEN 'aceptado' ELSE status END
    WHERE id = v_stop.id;
  END LOOP;

  UPDATE delivery_requests SET status = 'confirmado', confirmed_at = now(), confirmed_by = p_actor_id, updated_at = now() WHERE id = p_request_id;
  PERFORM delivery_log(p_request_id, 'confirmado', CASE WHEN p_actor_id IS NULL THEN 'sistema' ELSE 'tlaco' END, p_actor_id);
  RETURN 'confirmado';
END;
$$;

-- ── 3. Place a request from the carts ───────────────────────────────────────
-- Prices and quantities come from the carts, re-priced by the app a moment before; never from the payload.
CREATE FUNCTION public.delivery_place_request(p jsonb)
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

-- ── 4. The business answers from its link ───────────────────────────────────
CREATE FUNCTION public.delivery_supply_answer(p_supply_token text, p_has boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stop delivery_stops;
  v_request delivery_requests;
BEGIN
  SELECT r.* INTO v_request FROM delivery_requests r JOIN delivery_stops s ON s.request_id = r.id WHERE s.supply_token = p_supply_token FOR UPDATE OF r;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  SELECT * INTO v_stop FROM delivery_stops WHERE supply_token = p_supply_token FOR UPDATE;
  IF v_request.status NOT IN ('confirmado', 'comprando') OR v_stop.status NOT IN ('pendiente', 'aceptado') THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF p_has THEN
    UPDATE delivery_stops SET status = 'aceptado', answered_at = coalesce(answered_at, now()) WHERE id = v_stop.id;
    UPDATE orders SET status = 'in_progress', accepted_at = coalesce(accepted_at, now()), fulfillment_status = 'in_progress', updated_at = now()
    WHERE id = v_stop.order_id AND status IN ('assigned', 'pending_acceptance');
    PERFORM delivery_log(v_request.id, 'negocio_acepto', 'negocio', NULL, jsonb_build_object('stop_id', v_stop.id));
    RETURN 'aceptado';
  END IF;
  UPDATE delivery_stops SET answered_at = now() WHERE id = v_stop.id;
  PERFORM delivery_void_stop(v_stop.id, 'sin_producto');
  PERFORM delivery_log(v_request.id, 'negocio_no_tiene', 'negocio', NULL, jsonb_build_object('stop_id', v_stop.id));
  PERFORM delivery_recalc(v_request.id);
  PERFORM delivery_advance(v_request.id);
  RETURN 'sin_producto';
END;
$$;

-- ── 5. Shifts and assignment ────────────────────────────────────────────────
CREATE FUNCTION public.delivery_open_shift(p_courier_id uuid, p_zone_id uuid, p_window_key text, p_float numeric, p_actor_id uuid)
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

CREATE FUNCTION public.delivery_close_shift(p_shift_id uuid, p_handed_in numeric, p_reason text, p_actor_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shift delivery_shifts;
  v_expected numeric(10,2);
BEGIN
  SELECT * INTO v_shift FROM delivery_shifts WHERE id = p_shift_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_shift.closed_at IS NOT NULL THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF EXISTS (SELECT 1 FROM delivery_requests WHERE shift_id = p_shift_id AND status IN ('comprando', 'en_camino', 'no_entregado')) THEN
    RAISE EXCEPTION 'DELIVERY_SHIFT_BUSY';
  END IF;
  v_expected := delivery_cash_in_hand(p_shift_id);
  IF p_handed_in <> v_expected AND nullif(btrim(coalesce(p_reason, '')), '') IS NULL THEN RAISE EXCEPTION 'DELIVERY_REASON_REQUIRED'; END IF;
  UPDATE delivery_shifts SET closed_at = now(), expected_cash = v_expected, handed_in = p_handed_in, difference_reason = nullif(btrim(coalesce(p_reason, '')), '') WHERE id = p_shift_id;
  IF p_handed_in > 0 THEN
    INSERT INTO delivery_cash_entries (shift_id, kind, amount, created_by) VALUES (p_shift_id, 'corte', -p_handed_in, p_actor_id);
  END IF;
  RETURN jsonb_build_object('expected', v_expected, 'handed_in', p_handed_in, 'difference', p_handed_in - v_expected);
END;
$$;

CREATE FUNCTION public.delivery_assign(p_request_id uuid, p_courier_id uuid, p_actor_id uuid DEFAULT NULL)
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

CREATE FUNCTION public.delivery_courier_answer(p_request_id uuid, p_courier_id uuid, p_accepts boolean)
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

-- ── 6. Prices at the counter ────────────────────────────────────────────────
CREATE FUNCTION public.delivery_propose_price(p_item_id uuid, p_courier_id uuid, p_unit_price numeric)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item delivery_stop_items;
  v_request delivery_requests;
BEGIN
  SELECT r.* INTO v_request FROM delivery_requests r
  JOIN delivery_stops s ON s.request_id = r.id JOIN delivery_stop_items i ON i.stop_id = s.id WHERE i.id = p_item_id FOR UPDATE OF r;
  IF NOT FOUND OR v_request.courier_id IS DISTINCT FROM p_courier_id THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  SELECT * INTO v_item FROM delivery_stop_items WHERE id = p_item_id FOR UPDATE;
  IF v_request.status <> 'comprando' OR v_item.status <> 'pendiente' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  -- True when the neighbor has to be asked.
  IF p_unit_price <= greatest(delivery_price_limit(v_item.unit_price), coalesce(v_item.approved_unit_price, 0)) THEN RETURN false; END IF;
  UPDATE delivery_stop_items SET proposed_unit_price = p_unit_price WHERE id = p_item_id;
  PERFORM delivery_log(v_request.id, 'precio_por_aprobar', 'repartidor', p_courier_id, jsonb_build_object('item_id', p_item_id, 'unit_price', p_unit_price));
  RETURN true;
END;
$$;

CREATE FUNCTION public.delivery_answer_price(p_public_token text, p_item_id uuid, p_accepts boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item delivery_stop_items;
  v_request delivery_requests;
BEGIN
  SELECT r.* INTO v_request FROM delivery_requests r
  JOIN delivery_stops s ON s.request_id = r.id JOIN delivery_stop_items i ON i.stop_id = s.id
  WHERE i.id = p_item_id AND r.public_token = p_public_token FOR UPDATE OF r;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  SELECT * INTO v_item FROM delivery_stop_items WHERE id = p_item_id FOR UPDATE;
  IF v_request.status <> 'comprando' OR v_item.status <> 'pendiente' OR v_item.proposed_unit_price IS NULL THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  UPDATE delivery_stop_items
  SET approved_unit_price = CASE WHEN p_accepts THEN proposed_unit_price ELSE approved_unit_price END,
      status = CASE WHEN p_accepts THEN status ELSE 'falta' END, proposed_unit_price = NULL
  WHERE id = p_item_id;
  PERFORM delivery_log(v_request.id, CASE WHEN p_accepts THEN 'precio_aprobado' ELSE 'precio_rechazado' END, 'vecino', NULL, jsonb_build_object('item_id', p_item_id));
  PERFORM delivery_recalc(v_request.id);
END;
$$;

-- ── 7. Buy at one business ──────────────────────────────────────────────────
-- p_items: [{"id": uuid, "status": "comprado"|"falta", "unit_price": 136}], one per pending item.
CREATE FUNCTION public.delivery_close_stop(p_stop_id uuid, p_courier_id uuid, p_items jsonb, p_ticket_path text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_stop delivery_stops;
  v_order orders;
  v_pay_method text;
  v_item record;
  v_paid numeric(10,2) := 0;
  v_price numeric(10,2);
  v_status text;
BEGIN
  SELECT r.* INTO v_request FROM delivery_requests r JOIN delivery_stops s ON s.request_id = r.id WHERE s.id = p_stop_id FOR UPDATE OF r;
  IF NOT FOUND OR v_request.courier_id IS DISTINCT FROM p_courier_id THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  SELECT * INTO v_stop FROM delivery_stops WHERE id = p_stop_id FOR UPDATE;
  IF v_request.status <> 'comprando' OR v_stop.status NOT IN ('pendiente', 'aceptado') THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  SELECT pay_method INTO v_pay_method FROM delivery_businesses WHERE tenant_id = v_stop.tenant_id;
  SELECT * INTO v_order FROM orders WHERE id = v_stop.order_id FOR UPDATE;

  FOR v_item IN
    SELECT i.*, p.track_stock, p.type, x.status AS new_status, x.unit_price AS new_price
    FROM delivery_stop_items i
    JOIN products p ON p.id = i.product_id
    LEFT JOIN jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) AS x(id uuid, status text, unit_price numeric) ON x.id = i.id
    WHERE i.stop_id = p_stop_id AND i.status = 'pendiente'
  LOOP
    IF v_item.new_status IS NULL OR v_item.new_status NOT IN ('comprado', 'falta') THEN RAISE EXCEPTION 'DELIVERY_ITEM_MISSING'; END IF;
    IF v_item.new_status = 'falta' THEN
      UPDATE delivery_stop_items SET status = 'falta' WHERE id = v_item.id;
      CONTINUE;
    END IF;
    v_price := round(coalesce(v_item.new_price, v_item.unit_price), 2);
    IF v_price < 0 OR v_price > greatest(delivery_price_limit(v_item.unit_price), coalesce(v_item.approved_unit_price, 0)) THEN
      RAISE EXCEPTION USING MESSAGE = 'DELIVERY_PRICE_OVER_LIMIT', DETAIL = v_item.name_snapshot;
    END IF;
    UPDATE delivery_stop_items SET status = 'comprado', final_unit_price = v_price, proposed_unit_price = NULL WHERE id = v_item.id;
    v_paid := v_paid + v_price * v_item.quantity;

    IF v_order.status <> 'paid' THEN
      UPDATE order_items SET unit_price = v_price, subtotal = v_price * v_item.quantity WHERE id = v_item.order_item_id;
      -- The product is already in the courier's hands: a stale stock count cannot stop the sale.
      IF v_item.track_stock AND v_item.type = 'product' THEN
        IF v_item.product_variant_id IS NOT NULL THEN
          UPDATE product_variants SET stock = v_item.quantity, updated_at = now() WHERE id = v_item.product_variant_id AND stock < v_item.quantity;
        ELSE
          INSERT INTO product_inventory (product_id, quantity) VALUES (v_item.product_id, v_item.quantity)
          ON CONFLICT (product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = now() WHERE product_inventory.quantity < excluded.quantity;
        END IF;
      END IF;
    END IF;
  END LOOP;

  IF v_paid = 0 THEN
    PERFORM delivery_void_stop(p_stop_id, 'sin_producto');
    PERFORM delivery_log(v_request.id, 'negocio_no_tiene', 'repartidor', p_courier_id, jsonb_build_object('stop_id', p_stop_id));
  ELSE
    IF v_pay_method = 'efectivo' THEN
      IF delivery_cash_in_hand(v_request.shift_id) < v_paid THEN RAISE EXCEPTION 'DELIVERY_FUND_SHORT'; END IF;
      INSERT INTO delivery_cash_entries (shift_id, request_id, stop_id, kind, amount, created_by)
      VALUES (v_request.shift_id, v_request.id, p_stop_id, 'pago_negocio', -v_paid, p_courier_id);
    END IF;
    UPDATE delivery_stops SET status = 'comprado', paid_amount = v_paid, paid_how = v_pay_method, ticket_path = p_ticket_path, closed_at = now() WHERE id = p_stop_id;

    IF v_order.status <> 'paid' THEN
      DELETE FROM order_items oi USING delivery_stop_items i WHERE i.stop_id = p_stop_id AND i.status = 'falta' AND oi.id = i.order_item_id;
      INSERT INTO payments (order_id, provider, status, amount, payment_kind, funds_owner, idempotency_key, metadata)
      VALUES (v_stop.order_id, 'manual', 'approved', v_paid, 'single', 'tenant', 'delivery-stop:' || p_stop_id,
        jsonb_build_object('method', CASE WHEN v_pay_method = 'efectivo' THEN 'cash' ELSE 'transfer' END, 'source', 'tlaco_domicilio'));
      UPDATE orders SET subtotal = v_paid, total = v_paid, paid_total = v_paid, balance_due = 0, status = 'paid', paid_at = now(),
        payment_method = CASE WHEN v_pay_method = 'efectivo' THEN 'cash' ELSE 'transfer' END, fulfillment_status = 'ready',
        accepted_at = coalesce(accepted_at, now()), updated_at = now()
      WHERE id = v_stop.order_id;
    END IF;
    PERFORM delivery_log(v_request.id, 'comprado', 'repartidor', p_courier_id, jsonb_build_object('stop_id', p_stop_id, 'paid', v_paid));
  END IF;

  PERFORM delivery_recalc(v_request.id);
  v_status := delivery_advance(v_request.id);
  RETURN jsonb_build_object('paid', v_paid, 'status', v_status, 'cash_in_hand', delivery_cash_in_hand(v_request.shift_id));
END;
$$;

-- ── 8. At the door ──────────────────────────────────────────────────────────
-- A wrong code is an answer, not an error: the attempt has to stay counted.
CREATE FUNCTION public.delivery_complete(p_request_id uuid, p_courier_id uuid, p_code text, p_tip numeric DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_prepaid numeric(10,2);
  v_max_attempts constant integer := 5;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_request.courier_id IS DISTINCT FROM p_courier_id THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_request.status = 'entregado' THEN RETURN jsonb_build_object('ok', true, 'repeated', true, 'collect', 0); END IF;
  IF v_request.status <> 'en_camino' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF v_request.code_attempts >= v_max_attempts THEN RAISE EXCEPTION 'DELIVERY_CODE_LOCKED'; END IF;
  IF p_code IS DISTINCT FROM v_request.delivery_code THEN
    UPDATE delivery_requests SET code_attempts = code_attempts + 1 WHERE id = p_request_id;
    RETURN jsonb_build_object('ok', false, 'attempts_left', v_max_attempts - v_request.code_attempts - 1);
  END IF;

  IF v_request.payment_method = 'efectivo' THEN
    IF v_request.total > 0 THEN
      INSERT INTO delivery_cash_entries (shift_id, request_id, kind, amount, created_by)
      VALUES (v_request.shift_id, p_request_id, 'cobro_vecino', v_request.total, p_courier_id);
    END IF;
  ELSE
    -- Paid before buying: whatever was missing or cheaper goes back in cash.
    SELECT coalesce(sum(coalesce(received_amount, amount)), 0) INTO v_prepaid FROM delivery_payments WHERE request_id = p_request_id AND status = 'aprobado';
    IF v_prepaid > v_request.total THEN
      INSERT INTO delivery_cash_entries (shift_id, request_id, kind, amount, created_by)
      VALUES (v_request.shift_id, p_request_id, 'devolucion_vecino', v_request.total - v_prepaid, p_courier_id);
    END IF;
  END IF;

  UPDATE delivery_requests
  SET status = 'entregado', delivered_at = now(), closed_at = now(), tip_amount = coalesce(p_tip, tip_amount),
      payment_status = 'pagado', updated_at = now()
  WHERE id = p_request_id;
  UPDATE delivery_phones
  SET delivered_count = delivered_count + 1, trust = CASE WHEN trust = 'nuevo' THEN 'confiable' ELSE trust END, updated_at = now()
  WHERE phone_e164 = v_request.contact_phone;
  PERFORM delivery_log(p_request_id, 'entregado', 'repartidor', p_courier_id, jsonb_build_object('total', v_request.total));
  RETURN jsonb_build_object('ok', true, 'repeated', false, 'collect', CASE WHEN v_request.payment_method = 'efectivo' THEN v_request.total ELSE 0 END,
    'cash_in_hand', delivery_cash_in_hand(v_request.shift_id));
END;
$$;

CREATE FUNCTION public.delivery_mark_unreachable(p_request_id uuid, p_courier_id uuid, p_photo_path text, p_note text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_request.courier_id IS DISTINCT FROM p_courier_id THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_request.status <> 'en_camino' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF nullif(btrim(coalesce(p_photo_path, '')), '') IS NULL THEN RAISE EXCEPTION 'DELIVERY_PHOTO_REQUIRED'; END IF;
  UPDATE delivery_requests SET status = 'no_entregado', updated_at = now() WHERE id = p_request_id;
  UPDATE delivery_phones SET trust = CASE WHEN trust = 'bloqueado' THEN trust ELSE 'revisar' END, updated_at = now() WHERE phone_e164 = v_request.contact_phone;
  PERFORM delivery_log(p_request_id, 'nadie_abre', 'repartidor', p_courier_id, jsonb_build_object('photo_path', p_photo_path, 'note', p_note));
END;
$$;

-- The neighbor appeared: the same courier tries again.
CREATE FUNCTION public.delivery_retry(p_request_id uuid, p_actor_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE delivery_requests SET status = 'en_camino', code_attempts = 0, updated_at = now() WHERE id = p_request_id AND status IN ('no_entregado', 'en_camino');
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  PERFORM delivery_log(p_request_id, 'reintento', 'tlaco', p_actor_id);
END;
$$;

-- ── 9. Cancel ───────────────────────────────────────────────────────────────
-- Nothing bought: nobody pays. Something bought: the neighbor keeps it ('llevar'),
-- or an operator returns it ('regresar') or Tlaco absorbs it ('absorber').
CREATE FUNCTION public.delivery_cancel(p_request_id uuid, p_actor_kind text, p_actor_id uuid, p_reason text, p_note text DEFAULT NULL, p_goods_action text DEFAULT 'nada')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_stop delivery_stops;
  v_bought numeric(10,2);
  v_absorbed numeric(10,2) := 0;
  v_action text := coalesce(p_goods_action, 'nada');
  v_status text;
  v_folio uuid;
BEGIN
  IF p_actor_kind NOT IN ('vecino', 'tlaco') THEN RAISE EXCEPTION 'DELIVERY_FORBIDDEN'; END IF;
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_request.status IN ('entregado', 'cancelado') THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF p_actor_kind = 'vecino' AND v_request.status NOT IN ('por_confirmar', 'confirmado', 'comprando') THEN RAISE EXCEPTION 'DELIVERY_TOO_LATE'; END IF;

  SELECT coalesce(sum(paid_amount), 0) INTO v_bought FROM delivery_stops WHERE request_id = p_request_id AND status = 'comprado';
  IF v_bought = 0 THEN
    v_action := 'nada';
  ELSIF v_action NOT IN ('llevar', 'regresar', 'absorber') OR (p_actor_kind = 'vecino' AND v_action <> 'llevar')
     OR (v_action = 'llevar' AND v_request.status <> 'comprando') THEN
    RAISE EXCEPTION 'DELIVERY_ALREADY_BOUGHT';
  END IF;

  FOR v_stop IN SELECT * FROM delivery_stops WHERE request_id = p_request_id AND status IN ('pendiente', 'aceptado') LOOP
    PERFORM delivery_void_stop(v_stop.id, 'cancelado');
  END LOOP;

  IF v_action = 'regresar' THEN
    FOR v_stop IN SELECT * FROM delivery_stops WHERE request_id = p_request_id AND status = 'comprado' LOOP
      UPDATE delivery_stops SET status = 'cancelado' WHERE id = v_stop.id;
      UPDATE delivery_stop_items SET status = 'cancelado' WHERE stop_id = v_stop.id AND status = 'comprado';
      UPDATE payments SET status = 'refunded', updated_at = now() WHERE idempotency_key = 'delivery-stop:' || v_stop.id;
      UPDATE orders SET status = 'cancelled', rejection_reason = 'Se regresó la compra', updated_at = now() WHERE id = v_stop.order_id;
      IF v_stop.paid_how = 'efectivo' THEN
        INSERT INTO delivery_cash_entries (shift_id, request_id, stop_id, kind, amount, created_by)
        VALUES (v_request.shift_id, p_request_id, v_stop.id, 'devolucion_negocio', v_stop.paid_amount, p_actor_id);
      END IF;
    END LOOP;
  ELSIF v_action = 'absorber' THEN
    v_absorbed := v_bought;
  END IF;

  IF v_action = 'llevar' THEN
    PERFORM delivery_recalc(p_request_id);
    v_status := delivery_advance(p_request_id);
  ELSE
    UPDATE delivery_requests SET status = 'cancelado', closed_at = now(), updated_at = now() WHERE id = p_request_id;
    IF v_action <> 'absorber' THEN PERFORM delivery_recalc(p_request_id); END IF;
    v_status := 'cancelado';
  END IF;

  INSERT INTO delivery_cancellations (request_id, stage, actor_kind, actor_id, reason, note, goods_action, absorbed_amount)
  VALUES (p_request_id, v_request.status, p_actor_kind, p_actor_id, p_reason, nullif(btrim(coalesce(p_note, '')), ''), v_action, v_absorbed)
  RETURNING id INTO v_folio;
  IF v_bought > 0 AND p_actor_kind = 'vecino' THEN
    UPDATE delivery_phones
    SET late_cancellations = late_cancellations + 1, updated_at = now(),
        trust = CASE WHEN late_cancellations + 1 >= 2 AND trust = 'confiable' THEN 'revisar' ELSE trust END
    WHERE phone_e164 = v_request.contact_phone;
  END IF;
  PERFORM delivery_log(p_request_id, 'cancelacion', p_actor_kind, p_actor_id, jsonb_build_object('reason', p_reason, 'goods_action', v_action));
  RETURN jsonb_build_object('folio', v_folio, 'status', v_status, 'pays', (SELECT CASE WHEN status = 'cancelado' THEN 0 ELSE total END FROM delivery_requests WHERE id = p_request_id));
END;
$$;

-- ── 10. The business acts on its own order from its Tlaco board ─────────────
CREATE FUNCTION public.delivery_sync_from_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stop delivery_stops;
  v_mode text;
BEGIN
  SELECT s.* INTO v_stop FROM delivery_stops s WHERE s.order_id = NEW.id;
  IF NOT FOUND OR v_stop.status NOT IN ('pendiente', 'aceptado') THEN RETURN NEW; END IF;
  IF NEW.status = 'cancelled' THEN
    PERFORM delivery_void_stop(v_stop.id, 'sin_producto');
    PERFORM delivery_log(v_stop.request_id, 'negocio_no_tiene', 'negocio', NULL, jsonb_build_object('stop_id', v_stop.id));
  ELSIF NEW.status = 'paid' THEN
    SELECT mode INTO v_mode FROM delivery_requests WHERE id = v_stop.request_id;
    -- With home delivery the courier closes the stop, with the price and the ticket.
    IF v_mode <> 'recoger' THEN RETURN NEW; END IF;
    UPDATE delivery_stops SET status = 'comprado', paid_amount = NEW.total, paid_how = 'efectivo', closed_at = now() WHERE id = v_stop.id;
    UPDATE delivery_stop_items SET status = 'comprado', final_unit_price = unit_price WHERE stop_id = v_stop.id AND status = 'pendiente';
  ELSIF NEW.status IN ('assigned', 'in_progress') AND v_stop.status = 'pendiente' THEN
    UPDATE delivery_stops SET status = 'aceptado', answered_at = now() WHERE id = v_stop.id;
    PERFORM delivery_log(v_stop.request_id, 'negocio_acepto', 'negocio', NULL, jsonb_build_object('stop_id', v_stop.id));
    RETURN NEW;
  ELSE
    RETURN NEW;
  END IF;
  PERFORM delivery_recalc(v_stop.request_id);
  PERFORM delivery_advance(v_stop.request_id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER delivery_order_sync
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW WHEN (NEW.source = 'tlaco_domicilio' AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.delivery_sync_from_order();

-- ── 11. Service role only ───────────────────────────────────────────────────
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
