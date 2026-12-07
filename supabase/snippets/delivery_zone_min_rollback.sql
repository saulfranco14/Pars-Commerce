-- Reverts 20261209000001_delivery_zone_min_businesses.sql: every zone goes back to the full mix.
BEGIN;

ALTER TABLE public.delivery_zones DROP COLUMN IF EXISTS min_businesses;

COMMIT;
