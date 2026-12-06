-- =============================================================================
-- TLACO A DOMICILIO: zones, businesses, neighbors, couriers, requests and money.
--   * a request (delivery_requests) holds one normal order per business, created
--     when the request is confirmed; the shipping fee never enters that sale
--   * a zone is a set of H3 cells (resolution 8); one cell belongs to one zone
--   * a business is visible only when published, with a signed permission
--   * money and state change only through the functions in the next migration
-- Everything is service role only, like growth_*. Design: docs/DOMICILIO_DESIGN.md
-- Reverse: supabase/snippets/delivery_core_rollback.sql
-- =============================================================================

-- ── 1. Zones ────────────────────────────────────────────────────────────────
CREATE TABLE public.delivery_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 60),
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9-]{2,60}$'),
  municipio text NOT NULL CHECK (char_length(btrim(municipio)) BETWEEN 2 AND 60),
  municipio_slug text NOT NULL CHECK (municipio_slug ~ '^[a-z0-9-]{2,60}$'),
  center_lat double precision NOT NULL CHECK (center_lat BETWEEN 14 AND 33),
  center_lng double precision NOT NULL CHECK (center_lng BETWEEN -119 AND -86),
  status text NOT NULL DEFAULT 'armando' CHECK (status IN ('armando', 'abierta', 'pausada')),
  pause_message text CHECK (pause_message IS NULL OR char_length(pause_message) <= 200),
  paused_until timestamptz,
  -- [{"key":"comida","start":"12:30","end":"15:30"}], Mexico City wall time.
  windows jsonb NOT NULL DEFAULT '[{"key":"comida","start":"12:30","end":"15:30"},{"key":"cena","start":"18:30","end":"21:00"}]'::jsonb
    CHECK (jsonb_typeof(windows) = 'array'),
  -- Price by number of businesses in the request: 1, 2, 3. Free at launch.
  fees numeric(8,2)[] NOT NULL DEFAULT '{0,0,0}' CHECK (cardinality(fees) = 3 AND 0 <= ALL (fees)),
  courier_pay numeric(8,2)[] NOT NULL DEFAULT '{0,0,0}' CHECK (cardinality(courier_pay) = 3 AND 0 <= ALL (courier_pay)),
  min_purchase numeric(8,2) NOT NULL DEFAULT 0 CHECK (min_purchase >= 0),
  first_order_cap numeric(8,2) NOT NULL DEFAULT 400 CHECK (first_order_cap > 0),
  order_cap numeric(8,2) NOT NULL DEFAULT 700 CHECK (order_cap > 0),
  max_float numeric(8,2) NOT NULL DEFAULT 1000 CHECK (max_float > 0),
  cash_enabled boolean NOT NULL DEFAULT true,
  -- Off until the accountant, the lawyer or the owner say otherwise.
  transfer_enabled boolean NOT NULL DEFAULT false,
  card_enabled boolean NOT NULL DEFAULT false,
  external_couriers_enabled boolean NOT NULL DEFAULT false,
  credit_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (municipio_slug, slug)
);

CREATE TABLE public.delivery_zone_cells (
  cell text PRIMARY KEY CHECK (cell ~ '^88[0-9a-f]{13}$'),
  zone_id uuid NOT NULL REFERENCES public.delivery_zones(id) ON DELETE CASCADE
);
CREATE INDEX delivery_zone_cells_zone_idx ON public.delivery_zone_cells (zone_id);

-- ── 2. Businesses ───────────────────────────────────────────────────────────
CREATE TABLE public.delivery_businesses (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  zone_id uuid NOT NULL REFERENCES public.delivery_zones(id) ON DELETE RESTRICT,
  giro text NOT NULL CHECK (char_length(giro) BETWEEN 2 AND 40),
  -- How it learns about a request: nobody tells it, a link on its phone, or its Tlaco board.
  level text NOT NULL DEFAULT 'acompanado' CHECK (level IN ('acompanado', 'celular', 'tlaco')),
  status text NOT NULL DEFAULT 'borrador' CHECK (status IN ('borrador', 'publicado', 'pausado', 'baja')),
  paused_until timestamptz,
  lat double precision NOT NULL CHECK (lat BETWEEN 14 AND 33),
  lng double precision NOT NULL CHECK (lng BETWEEN -119 AND -86),
  cell text NOT NULL CHECK (cell ~ '^88[0-9a-f]{13}$'),
  address_text text NOT NULL CHECK (char_length(btrim(address_text)) BETWEEN 3 AND 200),
  reference text CHECK (reference IS NULL OR char_length(reference) <= 200),
  contact_name text CHECK (contact_name IS NULL OR char_length(contact_name) <= 80),
  contact_phone text CHECK (contact_phone IS NULL OR contact_phone ~ '^\+52[0-9]{10}$'),
  prep_minutes integer NOT NULL DEFAULT 10 CHECK (prep_minutes BETWEEN 0 AND 180),
  -- Picked up last so it arrives warm.
  served_hot boolean NOT NULL DEFAULT false,
  pay_method text NOT NULL DEFAULT 'efectivo' CHECK (pay_method IN ('efectivo', 'transferencia')),
  permission_signed_by text,
  permission_signed_at timestamptz,
  permission_path text,
  permission_recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Nobody appears before neighbors without saying yes.
  CONSTRAINT delivery_businesses_permission CHECK (status IN ('borrador', 'baja') OR (permission_signed_at IS NOT NULL AND permission_signed_by IS NOT NULL))
);
CREATE INDEX delivery_businesses_zone_idx ON public.delivery_businesses (zone_id, status, giro);

-- ── 3. Neighbors ────────────────────────────────────────────────────────────
-- One profile per device session. A phone number typed on another device never
-- opens somebody else's addresses; trust and limits follow the phone below.
CREATE TABLE public.delivery_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_hash text NOT NULL UNIQUE CHECK (session_hash ~ '^[0-9a-f]{64}$'),
  phone_e164 text CHECK (phone_e164 IS NULL OR phone_e164 ~ '^\+52[0-9]{10}$'),
  first_name text CHECK (first_name IS NULL OR char_length(btrim(first_name)) BETWEEN 2 AND 60),
  last_name text CHECK (last_name IS NULL OR char_length(last_name) <= 80),
  email text CHECK (email IS NULL OR char_length(email) <= 160),
  zone_id uuid REFERENCES public.delivery_zones(id) ON DELETE SET NULL,
  news_opt_in boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX delivery_customers_phone_idx ON public.delivery_customers (phone_e164) WHERE phone_e164 IS NOT NULL;

CREATE TABLE public.delivery_phones (
  phone_e164 text PRIMARY KEY CHECK (phone_e164 ~ '^\+52[0-9]{10}$'),
  -- nuevo and revisar are confirmed by a call before anything is bought.
  trust text NOT NULL DEFAULT 'nuevo' CHECK (trust IN ('nuevo', 'confiable', 'revisar', 'bloqueado')),
  delivered_count integer NOT NULL DEFAULT 0 CHECK (delivered_count >= 0),
  late_cancellations integer NOT NULL DEFAULT 0 CHECK (late_cancellations >= 0),
  note text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.delivery_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.delivery_customers(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'casa' CHECK (kind IN ('casa', 'trabajo', 'familiar')),
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 2 AND 60),
  address_text text NOT NULL CHECK (char_length(btrim(address_text)) BETWEEN 3 AND 200),
  reference text NOT NULL CHECK (char_length(btrim(reference)) BETWEEN 3 AND 200),
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  cell text NOT NULL CHECK (cell ~ '^88[0-9a-f]{13}$'),
  recipient_name text NOT NULL CHECK (char_length(btrim(recipient_name)) BETWEEN 2 AND 80),
  recipient_phone text NOT NULL CHECK (recipient_phone ~ '^\+52[0-9]{10}$'),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX delivery_addresses_customer_idx ON public.delivery_addresses (customer_id);
CREATE UNIQUE INDEX delivery_addresses_one_default ON public.delivery_addresses (customer_id) WHERE is_default;

CREATE TABLE public.delivery_favorites (
  customer_id uuid NOT NULL REFERENCES public.delivery_customers(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, tenant_id)
);
CREATE INDEX delivery_favorites_tenant_idx ON public.delivery_favorites (tenant_id);

CREATE TABLE public.delivery_saved_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.delivery_customers(id) ON DELETE CASCADE,
  address_id uuid REFERENCES public.delivery_addresses(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 60),
  -- 0 = Sunday. Both set: the neighbor is asked every week, nothing is bought alone.
  weekday integer CHECK (weekday BETWEEN 0 AND 6),
  deliver_at time,
  paused_until date,
  last_asked_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((weekday IS NULL) = (deliver_at IS NULL))
);
CREATE INDEX delivery_saved_lists_customer_idx ON public.delivery_saved_lists (customer_id);

CREATE TABLE public.delivery_saved_list_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id uuid NOT NULL REFERENCES public.delivery_saved_lists(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  product_variant_id uuid REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 50),
  if_missing text NOT NULL DEFAULT 'llamar' CHECK (if_missing IN ('llamar', 'cambiar', 'quitar'))
);
CREATE INDEX delivery_saved_list_items_list_idx ON public.delivery_saved_list_items (list_id);

-- "¿Falta tu negocio?": never visible to other neighbors.
CREATE TABLE public.delivery_business_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES public.delivery_customers(id) ON DELETE SET NULL,
  phone_e164 text CHECK (phone_e164 IS NULL OR phone_e164 ~ '^\+52[0-9]{10}$'),
  business_name text NOT NULL CHECK (char_length(btrim(business_name)) BETWEEN 2 AND 80),
  giro text NOT NULL CHECK (char_length(giro) BETWEEN 2 AND 40),
  place_text text NOT NULL CHECK (char_length(btrim(place_text)) BETWEEN 3 AND 200),
  lat double precision,
  lng double precision,
  cell text CHECK (cell IS NULL OR cell ~ '^88[0-9a-f]{13}$'),
  status text NOT NULL DEFAULT 'nuevo' CHECK (status IN ('nuevo', 'agendado', 'registrado', 'no_quiso')),
  merged_into uuid REFERENCES public.delivery_business_requests(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES public.growth_leads(id) ON DELETE SET NULL,
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  visit_at timestamptz,
  notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (merged_into IS DISTINCT FROM id)
);
CREATE INDEX delivery_business_requests_open_idx ON public.delivery_business_requests (status, cell) WHERE merged_into IS NULL;
CREATE INDEX delivery_business_requests_name_idx ON public.delivery_business_requests USING gin (business_name extensions.gin_trgm_ops);
CREATE INDEX delivery_business_requests_merged_idx ON public.delivery_business_requests (merged_into) WHERE merged_into IS NOT NULL;

-- Neighbors outside every zone who want to be told.
CREATE TABLE public.delivery_waitlist (
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+52[0-9]{10}$'),
  cell text NOT NULL CHECK (cell ~ '^88[0-9a-f]{13}$'),
  place_text text,
  created_at timestamptz NOT NULL DEFAULT now(),
  notified_at timestamptz,
  PRIMARY KEY (phone_e164, cell)
);
CREATE INDEX delivery_waitlist_cell_idx ON public.delivery_waitlist (cell);

-- ── 4. Couriers ─────────────────────────────────────────────────────────────
CREATE TABLE public.delivery_courier_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 3 AND 100),
  phone_e164 text NOT NULL UNIQUE CHECK (phone_e164 ~ '^\+52[0-9]{10}$'),
  vehicle text NOT NULL CHECK (vehicle IN ('pie', 'bici', 'moto', 'auto')),
  cells text[] NOT NULL DEFAULT '{}',
  shifts text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'en_lista' CHECK (status IN ('en_lista', 'contactado', 'aprobado', 'activo', 'no_por_ahora', 'salio')),
  exit_reason text,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.delivery_couriers (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  application_id uuid UNIQUE REFERENCES public.delivery_courier_applications(id) ON DELETE SET NULL,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 60),
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+52[0-9]{10}$'),
  relation text NOT NULL DEFAULT 'familia' CHECK (relation IN ('familia', 'externo')),
  vehicle text NOT NULL CHECK (vehicle IN ('pie', 'bici', 'moto', 'auto')),
  status text NOT NULL DEFAULT 'activo' CHECK (status IN ('activo', 'suspendido', 'baja')),
  id_document_path text,
  license_path text,
  plates text,
  insurance_expires_on date,
  contract_signed_at timestamptz,
  emergency_name text,
  emergency_phone text CHECK (emergency_phone IS NULL OR emergency_phone ~ '^\+52[0-9]{10}$'),
  max_float numeric(8,2) NOT NULL DEFAULT 1000 CHECK (max_float >= 0),
  max_active integer NOT NULL DEFAULT 2 CHECK (max_active BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- An outside courier never works without a signed contract.
  CONSTRAINT delivery_couriers_contract CHECK (relation = 'familia' OR status <> 'activo' OR contract_signed_at IS NOT NULL)
);

CREATE TABLE public.delivery_courier_cells (
  courier_id uuid NOT NULL REFERENCES public.delivery_couriers(user_id) ON DELETE CASCADE,
  cell text NOT NULL CHECK (cell ~ '^88[0-9a-f]{13}$'),
  PRIMARY KEY (courier_id, cell)
);

CREATE TABLE public.delivery_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  courier_id uuid NOT NULL REFERENCES public.delivery_couriers(user_id) ON DELETE RESTRICT,
  zone_id uuid NOT NULL REFERENCES public.delivery_zones(id) ON DELETE RESTRICT,
  window_key text NOT NULL,
  opened_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  expected_cash numeric(10,2),
  handed_in numeric(10,2) CHECK (handed_in IS NULL OR handed_in >= 0),
  difference numeric(10,2) GENERATED ALWAYS AS (handed_in - expected_cash) STORED,
  difference_reason text,
  CHECK ((closed_at IS NULL) = (handed_in IS NULL))
);
CREATE UNIQUE INDEX delivery_shifts_one_open ON public.delivery_shifts (courier_id) WHERE closed_at IS NULL;
CREATE INDEX delivery_shifts_zone_idx ON public.delivery_shifts (zone_id, opened_at DESC);

-- ── 5. Requests ─────────────────────────────────────────────────────────────
CREATE SEQUENCE public.delivery_request_number START 101;

CREATE TABLE public.delivery_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number bigint NOT NULL UNIQUE DEFAULT nextval('public.delivery_request_number'),
  public_token text NOT NULL UNIQUE CHECK (public_token ~ '^[0-9a-f]{64}$'),
  -- Only the neighbor sees it; it closes the delivery. Never the same as the number.
  delivery_code text NOT NULL CHECK (delivery_code ~ '^[0-9]{4}$'),
  code_attempts integer NOT NULL DEFAULT 0,
  idempotency_key text NOT NULL UNIQUE CHECK (char_length(idempotency_key) BETWEEN 8 AND 120),
  zone_id uuid NOT NULL REFERENCES public.delivery_zones(id) ON DELETE RESTRICT,
  customer_id uuid REFERENCES public.delivery_customers(id) ON DELETE SET NULL,
  source text NOT NULL DEFAULT 'web' CHECK (source IN ('web', 'telefono', 'programado')),
  mode text NOT NULL DEFAULT 'domicilio' CHECK (mode IN ('domicilio', 'recoger')),
  status text NOT NULL DEFAULT 'por_confirmar' CHECK (status IN ('por_confirmar', 'confirmado', 'comprando', 'en_camino', 'entregado', 'no_entregado', 'cancelado')),
  contact_name text NOT NULL CHECK (char_length(btrim(contact_name)) BETWEEN 2 AND 80),
  contact_phone text NOT NULL CHECK (contact_phone ~ '^\+52[0-9]{10}$'),
  recipient_name text,
  recipient_phone text,
  address_text text,
  address_reference text,
  lat double precision,
  lng double precision,
  scheduled_for timestamptz,
  goods_total numeric(10,2) NOT NULL CHECK (goods_total >= 0),
  delivery_fee numeric(8,2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  courier_pay numeric(8,2) NOT NULL DEFAULT 0 CHECK (courier_pay >= 0),
  total numeric(10,2) GENERATED ALWAYS AS (goods_total + delivery_fee) STORED,
  tip_amount numeric(8,2) NOT NULL DEFAULT 0 CHECK (tip_amount BETWEEN 0 AND 1000),
  payment_method text NOT NULL CHECK (payment_method IN ('efectivo', 'transferencia', 'tarjeta')),
  payment_status text NOT NULL DEFAULT 'pendiente' CHECK (payment_status IN ('pendiente', 'en_revision', 'pagado')),
  cash_with numeric(8,2) CHECK (cash_with IS NULL OR cash_with > 0),
  courier_id uuid REFERENCES public.delivery_couriers(user_id) ON DELETE RESTRICT,
  shift_id uuid REFERENCES public.delivery_shifts(id) ON DELETE RESTRICT,
  accepted_at timestamptz,
  confirmed_at timestamptz,
  confirmed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  on_the_way_at timestamptz,
  delivered_at timestamptz,
  closed_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT delivery_requests_address CHECK (mode = 'recoger' OR (address_text IS NOT NULL AND address_reference IS NOT NULL AND lat IS NOT NULL AND lng IS NOT NULL))
);
CREATE INDEX delivery_requests_zone_idx ON public.delivery_requests (zone_id, status, created_at DESC);
CREATE INDEX delivery_requests_customer_idx ON public.delivery_requests (customer_id, created_at DESC);
CREATE INDEX delivery_requests_courier_idx ON public.delivery_requests (courier_id, status) WHERE courier_id IS NOT NULL;
-- Free shipping: one request in progress per phone.
CREATE UNIQUE INDEX delivery_requests_one_active ON public.delivery_requests (contact_phone)
  WHERE status IN ('por_confirmar', 'confirmado', 'comprando', 'en_camino') AND scheduled_for IS NULL;

CREATE TABLE public.delivery_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.delivery_requests(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  -- Null until the request is confirmed, so a business never sees an unconfirmed one.
  order_id uuid UNIQUE REFERENCES public.orders(id) ON DELETE SET NULL,
  position integer NOT NULL CHECK (position BETWEEN 1 AND 3),
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'aceptado', 'comprado', 'sin_producto', 'cancelado')),
  -- The link a business answers from its phone without a password.
  supply_token text NOT NULL UNIQUE CHECK (supply_token ~ '^[0-9a-f]{64}$'),
  estimate numeric(10,2) NOT NULL CHECK (estimate >= 0),
  paid_amount numeric(10,2) CHECK (paid_amount IS NULL OR paid_amount >= 0),
  paid_how text CHECK (paid_how IS NULL OR paid_how IN ('efectivo', 'transferencia')),
  ticket_path text,
  answered_at timestamptz,
  closed_at timestamptz,
  UNIQUE (request_id, tenant_id),
  UNIQUE (request_id, position)
);
CREATE INDEX delivery_stops_tenant_idx ON public.delivery_stops (tenant_id, closed_at DESC);

CREATE TABLE public.delivery_stop_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stop_id uuid NOT NULL REFERENCES public.delivery_stops(id) ON DELETE CASCADE,
  order_item_id uuid REFERENCES public.order_items(id) ON DELETE SET NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  name_snapshot text NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 50),
  unit_price numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  list_unit_price numeric(10,2),
  promotion_id uuid REFERENCES public.promotions(id) ON DELETE SET NULL,
  group_id uuid,
  if_missing text NOT NULL DEFAULT 'llamar' CHECK (if_missing IN ('llamar', 'cambiar', 'quitar')),
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'comprado', 'falta', 'cancelado')),
  final_unit_price numeric(10,2) CHECK (final_unit_price IS NULL OR final_unit_price >= 0),
  -- What the courier found at the counter when it passes the 10% allowance, and what the neighbor accepted.
  proposed_unit_price numeric(10,2) CHECK (proposed_unit_price IS NULL OR proposed_unit_price >= 0),
  approved_unit_price numeric(10,2) CHECK (approved_unit_price IS NULL OR approved_unit_price >= 0)
);
CREATE INDEX delivery_stop_items_stop_idx ON public.delivery_stop_items (stop_id);

CREATE TABLE public.delivery_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id uuid NOT NULL REFERENCES public.delivery_requests(id) ON DELETE CASCADE,
  type text NOT NULL,
  actor_kind text NOT NULL CHECK (actor_kind IN ('vecino', 'negocio', 'repartidor', 'tlaco', 'sistema')),
  actor_id uuid,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX delivery_events_request_idx ON public.delivery_events (request_id, id);

CREATE TABLE public.delivery_cancellations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.delivery_requests(id) ON DELETE CASCADE,
  stage text NOT NULL,
  actor_kind text NOT NULL CHECK (actor_kind IN ('vecino', 'negocio', 'repartidor', 'tlaco')),
  actor_id uuid,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 2 AND 80),
  note text CHECK (note IS NULL OR char_length(note) <= 500),
  goods_action text NOT NULL DEFAULT 'nada' CHECK (goods_action IN ('nada', 'llevar', 'regresar', 'absorber')),
  absorbed_amount numeric(10,2) NOT NULL DEFAULT 0 CHECK (absorbed_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX delivery_cancellations_request_idx ON public.delivery_cancellations (request_id);

CREATE TABLE public.delivery_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.delivery_requests(id) ON DELETE CASCADE,
  item_ids uuid[] NOT NULL DEFAULT '{}',
  kind text NOT NULL CHECK (kind IN ('llego_mal', 'no_llego', 'es_otro', 'cobro_mal')),
  note text NOT NULL CHECK (char_length(btrim(note)) BETWEEN 3 AND 500),
  photo_path text,
  wants text NOT NULL CHECK (wants IN ('devolucion', 'otro_igual')),
  status text NOT NULL DEFAULT 'abierto' CHECK (status IN ('abierto', 'resuelto')),
  resolution text CHECK (resolution IS NULL OR resolution IN ('devolucion', 'volver_a_llevar', 'respuesta')),
  refund_amount numeric(10,2) CHECK (refund_amount IS NULL OR refund_amount >= 0),
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX delivery_reports_open_idx ON public.delivery_reports (created_at DESC) WHERE status = 'abierto';

CREATE TABLE public.delivery_ratings (
  request_id uuid NOT NULL REFERENCES public.delivery_requests(id) ON DELETE CASCADE,
  -- Null rates the delivery itself (1 to 5); a business gets 0 or 1.
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  score integer NOT NULL CHECK (score BETWEEN 0 AND 5),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX delivery_ratings_once ON public.delivery_ratings (request_id, coalesce(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- ── 6. Money ────────────────────────────────────────────────────────────────
-- What a courier carries is always the sum of this ledger. Tips never enter it.
CREATE TABLE public.delivery_cash_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shift_id uuid NOT NULL REFERENCES public.delivery_shifts(id) ON DELETE RESTRICT,
  request_id uuid REFERENCES public.delivery_requests(id) ON DELETE RESTRICT,
  stop_id uuid REFERENCES public.delivery_stops(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('fondo', 'pago_negocio', 'cobro_vecino', 'devolucion_negocio', 'devolucion_vecino', 'corte')),
  amount numeric(10,2) NOT NULL CHECK (amount <> 0),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (CASE WHEN kind IN ('pago_negocio', 'devolucion_vecino', 'corte') THEN amount < 0 ELSE amount > 0 END)
);
CREATE INDEX delivery_cash_entries_shift_idx ON public.delivery_cash_entries (shift_id);
CREATE UNIQUE INDEX delivery_cash_entries_once ON public.delivery_cash_entries (stop_id, kind) WHERE stop_id IS NOT NULL;
CREATE UNIQUE INDEX delivery_cash_entries_collected_once ON public.delivery_cash_entries (request_id) WHERE kind = 'cobro_vecino';

CREATE TABLE public.delivery_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.delivery_requests(id) ON DELETE RESTRICT,
  method text NOT NULL CHECK (method IN ('transferencia', 'tarjeta')),
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'en_revision' CHECK (status IN ('en_revision', 'aprobado', 'rechazado', 'devuelto')),
  proof_path text,
  external_id text,
  received_amount numeric(10,2),
  rejection_reason text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX delivery_payments_request_idx ON public.delivery_payments (request_id);
CREATE UNIQUE INDEX delivery_payments_external_once ON public.delivery_payments (external_id) WHERE external_id IS NOT NULL;

-- Given by Tlaco, never bought, and only for the shipping fee.
CREATE TABLE public.delivery_credit_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+52[0-9]{10}$'),
  request_id uuid REFERENCES public.delivery_requests(id) ON DELETE SET NULL,
  amount numeric(8,2) NOT NULL CHECK (amount <> 0),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 2 AND 120),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX delivery_credit_entries_phone_idx ON public.delivery_credit_entries (phone_e164);

-- ── 7. Ledgers and history only grow ────────────────────────────────────────
CREATE FUNCTION public.delivery_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'DELIVERY_APPEND_ONLY';
END;
$$;
CREATE TRIGGER delivery_cash_entries_append_only BEFORE UPDATE OR DELETE ON public.delivery_cash_entries
  FOR EACH ROW EXECUTE FUNCTION public.delivery_append_only();
CREATE TRIGGER delivery_events_append_only BEFORE UPDATE ON public.delivery_events
  FOR EACH ROW EXECUTE FUNCTION public.delivery_append_only();

-- ── 8. Service role only ────────────────────────────────────────────────────
DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'delivery_zones', 'delivery_zone_cells', 'delivery_businesses', 'delivery_customers', 'delivery_phones', 'delivery_addresses',
    'delivery_favorites', 'delivery_saved_lists', 'delivery_saved_list_items', 'delivery_business_requests', 'delivery_waitlist',
    'delivery_courier_applications', 'delivery_couriers', 'delivery_courier_cells', 'delivery_shifts', 'delivery_requests',
    'delivery_stops', 'delivery_stop_items', 'delivery_events', 'delivery_cancellations', 'delivery_reports', 'delivery_ratings',
    'delivery_cash_entries', 'delivery_payments', 'delivery_credit_entries'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', v_table);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', v_table);
  END LOOP;
END;
$$;
REVOKE ALL ON SEQUENCE public.delivery_request_number FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SEQUENCE public.delivery_request_number TO service_role;

-- Signed permissions, courier documents, tickets and transfer proofs.
INSERT INTO storage.buckets (id, name, public)
VALUES ('delivery-private', 'delivery-private', false)
ON CONFLICT (id) DO NOTHING;
