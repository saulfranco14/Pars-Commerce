-- Reverts 20261208000001_delivery_payments.sql: transfers, card, credit on shipping and
-- the cash-up review go away; the door works as in 20261204000003.
BEGIN;

DROP TRIGGER IF EXISTS delivery_requests_credit_back ON public.delivery_requests;
DROP FUNCTION IF EXISTS public.delivery_credit_back_on_cancel();
DROP FUNCTION IF EXISTS public.delivery_apply_credit(uuid);
DROP FUNCTION IF EXISTS public.delivery_give_credit(text, numeric, text, uuid, uuid);
DROP FUNCTION IF EXISTS public.delivery_credit_balance(text);
DROP FUNCTION IF EXISTS public.delivery_review_shift(uuid, text, uuid);
DROP FUNCTION IF EXISTS public.delivery_mark_refunded(uuid, uuid);
DROP FUNCTION IF EXISTS public.delivery_card_paid(uuid, text, numeric);
DROP FUNCTION IF EXISTS public.delivery_review_transfer(uuid, numeric, text, text, uuid);
DROP FUNCTION IF EXISTS public.delivery_submit_transfer(text, text);
DROP FUNCTION IF EXISTS public.delivery_settle(uuid, boolean, uuid);

CREATE OR REPLACE FUNCTION public.delivery_complete(p_request_id uuid, p_courier_id uuid, p_code text, p_tip numeric DEFAULT NULL)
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

DROP FUNCTION IF EXISTS public.delivery_paid_so_far(uuid);

ALTER TABLE public.delivery_shifts DROP COLUMN IF EXISTS review_note, DROP COLUMN IF EXISTS reviewed_by, DROP COLUMN IF EXISTS reviewed_at;
DROP INDEX IF EXISTS public.delivery_credit_entries_once;
ALTER TABLE public.delivery_credit_entries DROP COLUMN IF EXISTS kind;
ALTER TABLE public.delivery_payments DROP COLUMN IF EXISTS next_step;
ALTER TABLE public.delivery_requests DROP COLUMN IF EXISTS credit_used;
ALTER TABLE public.delivery_zones DROP CONSTRAINT IF EXISTS delivery_zones_transfer_account;
ALTER TABLE public.delivery_zones DROP COLUMN IF EXISTS transfer_bank, DROP COLUMN IF EXISTS transfer_holder, DROP COLUMN IF EXISTS transfer_clabe;

REVOKE ALL ON FUNCTION public.delivery_complete(uuid, uuid, text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delivery_complete(uuid, uuid, text, numeric) TO service_role;

COMMIT;
