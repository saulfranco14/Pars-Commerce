-- =============================================================================
-- PUBLIC CARTS: no longer readable or writable with the anon key.
--   The original policies were USING (true): anyone could list, change or delete
--   every cart. With one list across several businesses that exposes what each
--   person buys. Every cart now goes through the API, which checks the
--   fingerprint and uses the service role.
-- Deploy the code first: the previous /api/public-cart read carts with the anon key.
-- Reverse: supabase/snippets/close_public_carts_rollback.sql
-- =============================================================================

DROP POLICY IF EXISTS "public_carts: anon all" ON public.public_carts;
DROP POLICY IF EXISTS "public_cart_items: anon all" ON public.public_cart_items;

REVOKE ALL ON public.public_carts, public.public_cart_items FROM anon, authenticated;
GRANT ALL ON public.public_carts, public.public_cart_items TO service_role;
