-- AI spend limits after the 28 Nov 2026 bill (101 images in one day emptied the 100 MXN prepaid credit).
-- 1. New businesses get 10 Tlacos to start (was 30); grants already given are not touched.
-- 2. Studio stops generating for the day after 1 USD of estimated spend (was 25).
-- Reverse: supabase/snippets/ai_spend_limits_rollback.sql

CREATE OR REPLACE FUNCTION public.studio_grant_starter_credits(p_tenant_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_grant uuid;
BEGIN
  IF EXISTS(SELECT 1 FROM studio_credit_grants WHERE external_reference='starter:'||p_tenant_id::text) THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('studio:'||p_tenant_id::text,0));
  IF EXISTS(SELECT 1 FROM studio_credit_grants WHERE external_reference='starter:'||p_tenant_id::text) THEN RETURN false; END IF;
  INSERT INTO studio_credit_grants(tenant_id,kind,amount,remaining,external_reference)
    VALUES(p_tenant_id,'adjustment',10,10,'starter:'||p_tenant_id::text) RETURNING id INTO v_grant;
  INSERT INTO studio_credit_ledger(tenant_id,grant_id,delta,reason,external_reference)
    VALUES(p_tenant_id,v_grant,10,'adjustment','starter:'||p_tenant_id::text);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.studio_grant_starter_credits(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.studio_grant_starter_credits(uuid) TO service_role;

UPDATE public.studio_runtime_limits SET daily_budget_usd = 1 WHERE id = true;
