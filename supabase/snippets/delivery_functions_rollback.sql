-- Reverts 20261204000003_delivery_functions.sql. Run before delivery_core_rollback.sql.
BEGIN;

DROP TRIGGER IF EXISTS delivery_order_sync ON public.orders;
DO $$
DECLARE
  v_function record;
BEGIN
  FOR v_function IN
    SELECT oid::regprocedure AS signature FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace AND proname LIKE 'delivery\_%' AND proname <> 'delivery_append_only'
  LOOP
    EXECUTE format('DROP FUNCTION %s', v_function.signature);
  END LOOP;
END;
$$;

COMMIT;
