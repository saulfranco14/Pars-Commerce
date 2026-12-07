-- Reverts 20261204000001_close_public_carts.sql (carts become open to the anon key again).
BEGIN;

GRANT ALL ON public.public_carts, public.public_cart_items TO anon, authenticated;

DROP POLICY IF EXISTS "public_carts: anon all" ON public.public_carts;
CREATE POLICY "public_carts: anon all" ON public.public_carts FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_cart_items: anon all" ON public.public_cart_items;
CREATE POLICY "public_cart_items: anon all" ON public.public_cart_items FOR ALL USING (true) WITH CHECK (true);

COMMIT;
