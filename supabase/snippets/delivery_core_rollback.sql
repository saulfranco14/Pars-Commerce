-- Reverts 20261204000002_delivery_core.sql. Run delivery_functions_rollback.sql first.
-- The orders created for each business stay: they are real sales. Files in `delivery-private` are deleted by hand.
BEGIN;

DROP TABLE IF EXISTS
  public.delivery_credit_entries, public.delivery_payments, public.delivery_cash_entries, public.delivery_ratings, public.delivery_reports,
  public.delivery_cancellations, public.delivery_events, public.delivery_stop_items, public.delivery_stops, public.delivery_requests,
  public.delivery_shifts, public.delivery_courier_cells, public.delivery_couriers, public.delivery_courier_applications, public.delivery_waitlist,
  public.delivery_business_requests, public.delivery_saved_list_items, public.delivery_saved_lists, public.delivery_favorites,
  public.delivery_addresses, public.delivery_phones, public.delivery_customers, public.delivery_businesses, public.delivery_zone_cells, public.delivery_zones;
DROP SEQUENCE IF EXISTS public.delivery_request_number;
DROP FUNCTION IF EXISTS public.delivery_append_only();

COMMIT;
