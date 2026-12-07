-- =============================================================================
-- TLACO A DOMICILIO: paying before buying, credit and the cash-up review.
--   * transfer to Tlaco's account with a receipt that Tlaco approves or rejects;
--     a short transfer is topped up by another transfer, in cash at the door, or cancelled
--   * card through Mercado Pago, one payment to Tlaco, recorded once per MP payment
--   * at the door the courier collects what is still owed and returns what was paid over
--   * credit pays only the shipping fee and comes back if the request is cancelled
--   * Tlaco reviews each closed shift
-- Reverse: supabase/snippets/delivery_payments_rollback.sql
-- =============================================================================

-- ── 1. Columns ──────────────────────────────────────────────────────────────
ALTER TABLE public.delivery_zones
  ADD COLUMN transfer_clabe text CHECK (transfer_clabe IS NULL OR transfer_clabe ~ '^[0-9]{18}$'),
  ADD COLUMN transfer_holder text CHECK (transfer_holder IS NULL OR char_length(btrim(transfer_holder)) BETWEEN 3 AND 80),
  ADD COLUMN transfer_bank text CHECK (transfer_bank IS NULL OR char_length(btrim(transfer_bank)) BETWEEN 2 AND 40);
-- Transfers cannot be switched on without an account to send them to.
ALTER TABLE public.delivery_zones
  ADD CONSTRAINT delivery_zones_transfer_account CHECK (NOT transfer_enabled OR (transfer_clabe IS NOT NULL AND transfer_holder IS NOT NULL));

ALTER TABLE public.delivery_requests ADD COLUMN credit_used numeric(8,2) NOT NULL DEFAULT 0 CHECK (credit_used >= 0);

ALTER TABLE public.delivery_payments
  ADD COLUMN next_step text CHECK (next_step IS NULL OR next_step IN ('transferir', 'efectivo', 'cancelar'));

ALTER TABLE public.delivery_credit_entries
  ADD COLUMN kind text NOT NULL DEFAULT 'regalo' CHECK (kind IN ('regalo', 'uso', 'reembolso'));
CREATE UNIQUE INDEX delivery_credit_entries_once ON public.delivery_credit_entries (request_id, kind) WHERE kind IN ('uso', 'reembolso');

ALTER TABLE public.delivery_shifts
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN review_note text CHECK (review_note IS NULL OR char_length(review_note) <= 300);

-- ── 2. Paid so far ──────────────────────────────────────────────────────────
CREATE FUNCTION public.delivery_paid_so_far(p_request_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(sum(coalesce(received_amount, amount)), 0)::numeric(10,2)
  FROM delivery_payments WHERE request_id = p_request_id AND status = 'aprobado';
$$;

-- Marks the request paid once the money covers it; a trusted phone is confirmed right away.
CREATE FUNCTION public.delivery_settle(p_request_id uuid, p_force boolean, p_actor_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_trust text;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF v_request.status = 'cancelado' THEN RETURN v_request.payment_status; END IF;
  IF NOT p_force AND delivery_paid_so_far(p_request_id) < v_request.total THEN
    UPDATE delivery_requests SET payment_status = 'pendiente', updated_at = now() WHERE id = p_request_id;
    RETURN 'pendiente';
  END IF;
  UPDATE delivery_requests SET payment_status = 'pagado', updated_at = now() WHERE id = p_request_id;
  SELECT trust INTO v_trust FROM delivery_phones WHERE phone_e164 = v_request.contact_phone;
  IF v_request.status = 'por_confirmar' AND v_trust = 'confiable' THEN PERFORM delivery_confirm(p_request_id, p_actor_id); END IF;
  RETURN 'pagado';
END;
$$;

-- ── 3. Transfer ─────────────────────────────────────────────────────────────
CREATE FUNCTION public.delivery_submit_transfer(p_public_token text, p_proof_path text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_due numeric(10,2);
  v_id uuid;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE public_token = p_public_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_request.payment_method <> 'transferencia' OR v_request.status <> 'por_confirmar' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF v_request.payment_status = 'en_revision' THEN RAISE EXCEPTION 'DELIVERY_PAYMENT_IN_REVIEW'; END IF;
  IF v_request.payment_status <> 'pendiente' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF nullif(btrim(coalesce(p_proof_path, '')), '') IS NULL THEN RAISE EXCEPTION 'DELIVERY_PROOF_REQUIRED'; END IF;
  v_due := v_request.total - delivery_paid_so_far(v_request.id);
  IF v_due <= 0 THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  INSERT INTO delivery_payments (request_id, method, amount, status, proof_path)
  VALUES (v_request.id, 'transferencia', v_due, 'en_revision', p_proof_path) RETURNING id INTO v_id;
  UPDATE delivery_requests SET payment_status = 'en_revision', updated_at = now() WHERE id = v_request.id;
  PERFORM delivery_log(v_request.id, 'transferencia', 'vecino', NULL, jsonb_build_object('amount', v_due));
  RETURN jsonb_build_object('payment_id', v_id, 'amount', v_due);
END;
$$;

-- What arrived decides: all of it approves; less needs a reason and what follows.
CREATE FUNCTION public.delivery_review_transfer(p_payment_id uuid, p_received numeric, p_reason text, p_next text, p_actor_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment delivery_payments;
  v_request delivery_requests;
  v_status text;
BEGIN
  SELECT * INTO v_payment FROM delivery_payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND OR v_payment.method <> 'transferencia' THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_payment.status <> 'en_revision' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  SELECT * INTO v_request FROM delivery_requests WHERE id = v_payment.request_id FOR UPDATE;
  IF p_received IS NULL OR p_received < 0 OR p_received > 100000 THEN RAISE EXCEPTION 'DELIVERY_AMOUNT_INVALID'; END IF;

  IF p_received >= v_payment.amount THEN
    UPDATE delivery_payments SET status = 'aprobado', received_amount = p_received, reviewed_by = p_actor_id, reviewed_at = now() WHERE id = p_payment_id;
    PERFORM delivery_log(v_request.id, 'pago_aprobado', 'tlaco', p_actor_id, jsonb_build_object('received', p_received));
    RETURN jsonb_build_object('status', 'aprobado', 'payment_status', delivery_settle(v_request.id, false, p_actor_id));
  END IF;

  IF nullif(btrim(coalesce(p_reason, '')), '') IS NULL THEN RAISE EXCEPTION 'DELIVERY_REASON_REQUIRED'; END IF;
  IF p_next IS NULL OR p_next NOT IN ('transferir', 'efectivo', 'cancelar') OR (p_next = 'efectivo' AND p_received = 0) THEN RAISE EXCEPTION 'DELIVERY_AMOUNT_INVALID'; END IF;
  -- Money that did arrive stays approved: it counts, or it is returned if the request is cancelled.
  UPDATE delivery_payments
  SET status = CASE WHEN p_received > 0 THEN 'aprobado' ELSE 'rechazado' END, received_amount = p_received,
      rejection_reason = btrim(p_reason), next_step = p_next, reviewed_by = p_actor_id, reviewed_at = now()
  WHERE id = p_payment_id;
  PERFORM delivery_log(v_request.id, 'pago_rechazado', 'tlaco', p_actor_id, jsonb_build_object('received', p_received, 'reason', btrim(p_reason), 'next', p_next));

  IF p_next = 'cancelar' THEN
    PERFORM delivery_cancel(v_request.id, 'tlaco', p_actor_id, 'No se completó el pago', btrim(p_reason), 'nada');
    v_status := 'cancelado';
  ELSIF p_next = 'efectivo' THEN
    v_status := delivery_settle(v_request.id, true, p_actor_id);
  ELSE
    v_status := delivery_settle(v_request.id, false, p_actor_id);
  END IF;
  RETURN jsonb_build_object('status', CASE WHEN p_received > 0 THEN 'aprobado' ELSE 'rechazado' END, 'payment_status', v_status);
END;
$$;

-- ── 4. Card ─────────────────────────────────────────────────────────────────
-- Called by the webhook and by the neighbor's return page; the MP payment id makes it count once.
CREATE FUNCTION public.delivery_card_paid(p_request_id uuid, p_external_id text, p_amount numeric)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_request.payment_method <> 'tarjeta' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'DELIVERY_AMOUNT_INVALID'; END IF;
  IF EXISTS (SELECT 1 FROM delivery_payments WHERE external_id = p_external_id) THEN RETURN v_request.payment_status; END IF;
  INSERT INTO delivery_payments (request_id, method, amount, status, external_id, received_amount, reviewed_at)
  VALUES (p_request_id, 'tarjeta', p_amount, 'aprobado', p_external_id, p_amount, now());
  PERFORM delivery_log(p_request_id, 'pago_tarjeta', 'vecino', NULL, jsonb_build_object('amount', p_amount, 'external_id', p_external_id));
  RETURN delivery_settle(p_request_id, false, NULL);
END;
$$;

-- Money of a cancelled request that Tlaco already sent back.
CREATE FUNCTION public.delivery_mark_refunded(p_payment_id uuid, p_actor_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE delivery_payments p SET status = 'devuelto', reviewed_by = p_actor_id, reviewed_at = now()
  FROM delivery_requests r
  WHERE p.id = p_payment_id AND r.id = p.request_id AND p.status = 'aprobado' AND r.status = 'cancelado';
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
END;
$$;

-- ── 5. At the door ──────────────────────────────────────────────────────────
-- Same as before, and a prepaid request settles the difference in cash either way.
CREATE OR REPLACE FUNCTION public.delivery_complete(p_request_id uuid, p_courier_id uuid, p_code text, p_tip numeric DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_prepaid numeric(10,2) := 0;
  v_collect numeric(10,2) := 0;
  v_give_back numeric(10,2) := 0;
  v_max_attempts constant integer := 5;
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_request.courier_id IS DISTINCT FROM p_courier_id THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  IF v_request.status = 'entregado' THEN RETURN jsonb_build_object('ok', true, 'repeated', true, 'collect', 0, 'give_back', 0); END IF;
  IF v_request.status <> 'en_camino' THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
  IF v_request.code_attempts >= v_max_attempts THEN RAISE EXCEPTION 'DELIVERY_CODE_LOCKED'; END IF;
  IF p_code IS DISTINCT FROM v_request.delivery_code THEN
    UPDATE delivery_requests SET code_attempts = code_attempts + 1 WHERE id = p_request_id;
    RETURN jsonb_build_object('ok', false, 'attempts_left', v_max_attempts - v_request.code_attempts - 1);
  END IF;

  IF v_request.payment_method <> 'efectivo' THEN v_prepaid := delivery_paid_so_far(p_request_id); END IF;
  v_collect := greatest(v_request.total - v_prepaid, 0);
  v_give_back := greatest(v_prepaid - v_request.total, 0);
  IF v_collect > 0 THEN
    INSERT INTO delivery_cash_entries (shift_id, request_id, kind, amount, created_by)
    VALUES (v_request.shift_id, p_request_id, 'cobro_vecino', v_collect, p_courier_id);
  END IF;
  IF v_give_back > 0 THEN
    INSERT INTO delivery_cash_entries (shift_id, request_id, kind, amount, created_by)
    VALUES (v_request.shift_id, p_request_id, 'devolucion_vecino', -v_give_back, p_courier_id);
  END IF;

  UPDATE delivery_requests
  SET status = 'entregado', delivered_at = now(), closed_at = now(), tip_amount = coalesce(p_tip, tip_amount),
      payment_status = 'pagado', updated_at = now()
  WHERE id = p_request_id;
  UPDATE delivery_phones
  SET delivered_count = delivered_count + 1, trust = CASE WHEN trust = 'nuevo' THEN 'confiable' ELSE trust END, updated_at = now()
  WHERE phone_e164 = v_request.contact_phone;
  PERFORM delivery_log(p_request_id, 'entregado', 'repartidor', p_courier_id, jsonb_build_object('total', v_request.total, 'collect', v_collect, 'give_back', v_give_back));
  RETURN jsonb_build_object('ok', true, 'repeated', false, 'collect', v_collect, 'give_back', v_give_back,
    'cash_in_hand', delivery_cash_in_hand(v_request.shift_id));
END;
$$;

-- ── 6. Credit, only for shipping ────────────────────────────────────────────
CREATE FUNCTION public.delivery_credit_balance(p_phone text)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(sum(amount), 0)::numeric(8,2) FROM delivery_credit_entries WHERE phone_e164 = p_phone;
$$;

CREATE FUNCTION public.delivery_give_credit(p_phone text, p_amount numeric, p_reason text, p_request_id uuid, p_actor_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 500 THEN RAISE EXCEPTION 'DELIVERY_AMOUNT_INVALID'; END IF;
  INSERT INTO delivery_credit_entries (phone_e164, request_id, amount, reason, kind, created_by)
  VALUES (p_phone, p_request_id, p_amount, btrim(p_reason), 'regalo', p_actor_id);
  RETURN delivery_credit_balance(p_phone);
END;
$$;

-- Right after placing: the balance pays as much of the fee as it can, never the products.
CREATE FUNCTION public.delivery_apply_credit(p_request_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request delivery_requests;
  v_enabled boolean;
  v_use numeric(8,2);
BEGIN
  SELECT * INTO v_request FROM delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_NOT_FOUND'; END IF;
  SELECT credit_enabled INTO v_enabled FROM delivery_zones WHERE id = v_request.zone_id;
  IF NOT v_enabled OR v_request.credit_used > 0 OR v_request.delivery_fee <= 0 OR v_request.payment_status <> 'pendiente'
     OR v_request.status NOT IN ('por_confirmar', 'confirmado') THEN
    RETURN 0;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('delivery_credit:' || v_request.contact_phone));
  v_use := least(delivery_credit_balance(v_request.contact_phone), v_request.delivery_fee);
  IF v_use <= 0 THEN RETURN 0; END IF;
  UPDATE delivery_requests SET delivery_fee = delivery_fee - v_use, credit_used = v_use, updated_at = now() WHERE id = p_request_id;
  INSERT INTO delivery_credit_entries (phone_e164, request_id, amount, reason, kind)
  VALUES (v_request.contact_phone, p_request_id, -v_use, 'Envío del pedido ' || v_request.number, 'uso');
  RETURN v_use;
END;
$$;

CREATE FUNCTION public.delivery_credit_back_on_cancel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO delivery_credit_entries (phone_e164, request_id, amount, reason, kind)
  VALUES (NEW.contact_phone, NEW.id, NEW.credit_used, 'Pedido ' || NEW.number || ' cancelado', 'reembolso')
  ON CONFLICT (request_id, kind) WHERE kind IN ('uso', 'reembolso') DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER delivery_requests_credit_back AFTER UPDATE OF status ON public.delivery_requests
  FOR EACH ROW WHEN (NEW.status = 'cancelado' AND OLD.status <> 'cancelado' AND NEW.credit_used > 0)
  EXECUTE FUNCTION public.delivery_credit_back_on_cancel();

-- ── 7. Cash-up review ───────────────────────────────────────────────────────
CREATE FUNCTION public.delivery_review_shift(p_shift_id uuid, p_note text, p_actor_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE delivery_shifts
  SET reviewed_at = now(), reviewed_by = p_actor_id, review_note = nullif(btrim(coalesce(p_note, '')), '')
  WHERE id = p_shift_id AND closed_at IS NOT NULL AND reviewed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'DELIVERY_WRONG_STATE'; END IF;
END;
$$;

-- ── 8. Service role only ────────────────────────────────────────────────────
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
