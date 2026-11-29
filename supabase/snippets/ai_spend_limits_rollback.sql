-- Reverts 20261129000002_ai_spend_limits.sql: starter grant back to 30 Tlacos and Studio daily budget back to 25 USD.
BEGIN;
CREATE OR REPLACE FUNCTION public.studio_grant_starter_credits(p_tenant_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_grant uuid;
BEGIN
  IF EXISTS(SELECT 1 FROM studio_credit_grants WHERE external_reference='starter:'||p_tenant_id::text) THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('studio:'||p_tenant_id::text,0));
  IF EXISTS(SELECT 1 FROM studio_credit_grants WHERE external_reference='starter:'||p_tenant_id::text) THEN RETURN false; END IF;
  INSERT INTO studio_credit_grants(tenant_id,kind,amount,remaining,external_reference)
    VALUES(p_tenant_id,'adjustment',30,30,'starter:'||p_tenant_id::text) RETURNING id INTO v_grant;
  INSERT INTO studio_credit_ledger(tenant_id,grant_id,delta,reason,external_reference)
    VALUES(p_tenant_id,v_grant,30,'adjustment','starter:'||p_tenant_id::text);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.studio_grant_starter_credits(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.studio_grant_starter_credits(uuid) TO service_role;
UPDATE public.studio_runtime_limits SET daily_budget_usd = 25 WHERE id = true;
COMMIT;
