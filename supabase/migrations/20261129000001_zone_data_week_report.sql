-- =============================================================================
-- ZONE DATA + MONDAY REPORT
--   * geo_datasets: edition and load date of each public source
--   * geo_businesses: DENUE establishments for CDMX and Estado de México, apart from prospecting
--   * geo_attractors: schools, health, churches, sports and markets that draw people
--   * geo_agebs: Censo 2020 people per urban AGEB, placed at the mean of its DENUE businesses
--   * geo_economic_census: Censos Económicos 2024 by municipio and SCIAN code
--   * geo_zone_summary / geo_zone_points: what the reports read around a point
--   * tenant_week_reports + week_report_claim: Monday run plus two refreshes a week
--   * tenant_expenses, tenant_zone_watch, user_notice_dismissals, ai_usage_events
--   * week_report_cron_tick: scheduled from supabase/snippets/week_report_cron_schedule.sql
-- Public data rows are loaded by scripts/geo/importGeoData.mjs after this migration.
-- Reverse: supabase/snippets/zone_week_report_rollback.sql
-- =============================================================================

-- ── 1. Grid and distance ────────────────────────────────────────────────────
-- 0.01° cells (about 1.1 km): a 1 km radius reads the 3x3 cells around a point.
CREATE OR REPLACE FUNCTION public.geo_cell(p_lat double precision, p_lng double precision)
RETURNS integer
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT (floor(p_lat * 100)::integer * 100000) + (floor(p_lng * 100)::integer + 50000)
$$;

CREATE OR REPLACE FUNCTION public.geo_cells(p_lat double precision, p_lng double precision, p_radius_m integer)
RETURNS integer[]
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT array_agg(((floor(p_lat * 100)::integer + dy) * 100000) + (floor(p_lng * 100)::integer + dx + 50000))
  FROM generate_series(-(ceil(p_radius_m / 1050.0)::integer), ceil(p_radius_m / 1050.0)::integer) AS dy,
       generate_series(-(ceil(p_radius_m / 1050.0)::integer), ceil(p_radius_m / 1050.0)::integer) AS dx
$$;

CREATE OR REPLACE FUNCTION public.geo_distance_m(p_lat1 double precision, p_lng1 double precision, p_lat2 double precision, p_lng2 double precision)
RETURNS double precision
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT 6371000 * 2 * asin(sqrt(
    power(sin(radians(p_lat2 - p_lat1) / 2), 2)
    + cos(radians(p_lat1)) * cos(radians(p_lat2)) * power(sin(radians(p_lng2 - p_lng1) / 2), 2)
  ))
$$;

-- Share of a round area (radius p_area_r, centre p_d metres away) that falls inside a circle of radius p_r.
-- An AGEB is several hundred metres wide, so its people are counted by overlap, not by its centre.
CREATE OR REPLACE FUNCTION public.geo_overlap_share(p_d double precision, p_r double precision, p_area_r double precision)
RETURNS double precision
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT CASE
    WHEN p_d >= p_r + p_area_r THEN 0
    WHEN p_d <= abs(p_r - p_area_r) THEN power(least(p_r, p_area_r), 2) / power(p_area_r, 2)
    ELSE (
      power(p_area_r, 2) * acos(greatest(-1, least(1, (p_d * p_d + p_area_r * p_area_r - p_r * p_r) / (2 * p_d * p_area_r))))
      + power(p_r, 2) * acos(greatest(-1, least(1, (p_d * p_d + p_r * p_r - p_area_r * p_area_r) / (2 * p_d * p_r))))
      - 0.5 * sqrt(greatest(0, (-p_d + p_area_r + p_r) * (p_d + p_area_r - p_r) * (p_d - p_area_r + p_r) * (p_d + p_area_r + p_r)))
    ) / (pi() * power(p_area_r, 2))
  END
$$;

-- ── 2. Public data ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.geo_datasets (
  name text PRIMARY KEY,
  edition text NOT NULL,
  coverage text NOT NULL,
  row_count integer NOT NULL DEFAULT 0,
  loaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.geo_businesses (
  denue_id bigint PRIMARY KEY,
  name text NOT NULL,
  scian integer NOT NULL,
  workers smallint NOT NULL DEFAULT 3,
  cve_mun integer NOT NULL,
  lat real NOT NULL,
  lng real NOT NULL,
  cell integer GENERATED ALWAYS AS (public.geo_cell(lat, lng)) STORED,
  edition integer NOT NULL
);
CREATE INDEX IF NOT EXISTS geo_businesses_cell_idx ON public.geo_businesses (cell, scian);

CREATE TABLE IF NOT EXISTS public.geo_attractors (
  id bigint PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('escuela', 'salud', 'iglesia', 'deporte', 'mercado', 'plaza')),
  name text NOT NULL,
  size integer NOT NULL DEFAULT 0,
  lat real NOT NULL,
  lng real NOT NULL,
  cell integer GENERATED ALWAYS AS (public.geo_cell(lat, lng)) STORED,
  edition integer NOT NULL
);
CREATE INDEX IF NOT EXISTS geo_attractors_cell_idx ON public.geo_attractors (cell);

CREATE TABLE IF NOT EXISTS public.geo_agebs (
  cvegeo text PRIMARY KEY,
  cve_mun integer NOT NULL,
  lat real NOT NULL,
  lng real NOT NULL,
  cell integer GENERATED ALWAYS AS (public.geo_cell(lat, lng)) STORED,
  radius_m smallint NOT NULL DEFAULT 400,
  people integer NOT NULL DEFAULT 0,
  kids integer NOT NULL DEFAULT 0,
  youth integer NOT NULL DEFAULT 0,
  seniors integer NOT NULL DEFAULT 0,
  women integer NOT NULL DEFAULT 0,
  homes integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS geo_agebs_cell_idx ON public.geo_agebs (cell);

CREATE TABLE IF NOT EXISTS public.geo_municipios (
  cve_mun integer PRIMARY KEY,
  name text NOT NULL,
  state text NOT NULL
);

-- Census money is stored in pesos (INEGI publishes millions).
CREATE TABLE IF NOT EXISTS public.geo_economic_census (
  cve_mun integer NOT NULL,
  scian text NOT NULL,
  units integer NOT NULL,
  workers integer NOT NULL,
  income_mxn numeric(16, 0) NOT NULL,
  year smallint NOT NULL,
  PRIMARY KEY (cve_mun, scian)
);

ALTER TABLE public.geo_datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.geo_businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.geo_attractors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.geo_agebs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.geo_municipios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.geo_economic_census ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.geo_datasets, public.geo_businesses, public.geo_attractors, public.geo_agebs, public.geo_municipios, public.geo_economic_census FROM anon, authenticated;

-- ── 3. Around a point ───────────────────────────────────────────────────────
-- Same-giro counts, people from the census, workers from DENUE sizes and the places that draw people.
CREATE OR REPLACE FUNCTION public.geo_zone_summary(
  p_lat double precision,
  p_lng double precision,
  p_scian integer[]
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH biz AS (
    SELECT b.scian, b.workers, geo_distance_m(p_lat, p_lng, b.lat, b.lng) AS d
    FROM geo_businesses b
    WHERE b.cell = ANY (geo_cells(p_lat, p_lng, 2000))
  ),
  agebs AS (
    SELECT a.*, geo_distance_m(p_lat, p_lng, a.lat, a.lng) AS d
    FROM geo_agebs a
    WHERE a.cell = ANY (geo_cells(p_lat, p_lng, 2500))
  ),
  people AS (
    SELECT r.radius, sum(a.people * s.share) AS people, sum(a.kids * s.share) AS kids, sum(a.youth * s.share) AS youth,
           sum(a.seniors * s.share) AS seniors, sum(a.women * s.share) AS women, sum(a.homes * s.share) AS homes
    FROM (VALUES (500), (1000)) AS r (radius)
    CROSS JOIN agebs a
    CROSS JOIN LATERAL (SELECT geo_overlap_share(a.d, r.radius, a.radius_m) AS share) s
    GROUP BY r.radius
  ),
  near AS (
    SELECT t.kind, t.name, t.size, round(geo_distance_m(p_lat, p_lng, t.lat, t.lng))::integer AS d
    FROM geo_attractors t
    WHERE t.cell = ANY (geo_cells(p_lat, p_lng, 800))
  )
  SELECT jsonb_build_object(
    'same500', (SELECT count(*) FROM biz WHERE scian = ANY (p_scian) AND d <= 500 AND d > 15),
    'same1000', (SELECT count(*) FROM biz WHERE scian = ANY (p_scian) AND d <= 1000 AND d > 15),
    'same2000', (SELECT count(*) FROM biz WHERE scian = ANY (p_scian) AND d <= 2000 AND d > 15),
    'nearestM', (SELECT round(min(d))::integer FROM biz WHERE scian = ANY (p_scian) AND d > 15),
    'businesses500', (SELECT count(*) FROM biz WHERE d <= 500),
    'workers500', (SELECT coalesce(sum(workers), 0) FROM biz WHERE d <= 500),
    'people500', (SELECT coalesce(round(people), 0) FROM people WHERE radius = 500),
    'people1000', (SELECT coalesce(round(people), 0) FROM people WHERE radius = 1000),
    'kids500', (SELECT coalesce(round(kids), 0) FROM people WHERE radius = 500),
    'youth500', (SELECT coalesce(round(youth), 0) FROM people WHERE radius = 500),
    'seniors500', (SELECT coalesce(round(seniors), 0) FROM people WHERE radius = 500),
    'women500', (SELECT coalesce(round(women), 0) FROM people WHERE radius = 500),
    'homes500', (SELECT coalesce(round(homes), 0) FROM people WHERE radius = 500),
    'attractors', coalesce((
      SELECT jsonb_agg(jsonb_build_object('kind', n.kind, 'name', n.name, 'size', n.size, 'distanceM', n.d) ORDER BY n.d)
      FROM (SELECT * FROM near WHERE d <= 800 ORDER BY d LIMIT 12) n
    ), '[]'::jsonb)
  )
$$;

CREATE OR REPLACE FUNCTION public.geo_zone_points(
  p_lat double precision,
  p_lng double precision,
  p_scian integer[],
  p_radius_m integer DEFAULT 1000
)
RETURNS TABLE (name text, lat double precision, lng double precision, distance_m integer)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT b.name, b.lat::double precision, b.lng::double precision, round(geo_distance_m(p_lat, p_lng, b.lat, b.lng))::integer
  FROM geo_businesses b
  WHERE b.cell = ANY (geo_cells(p_lat, p_lng, p_radius_m))
    AND b.scian = ANY (p_scian)
    AND geo_distance_m(p_lat, p_lng, b.lat, b.lng) BETWEEN 15 AND p_radius_m
  ORDER BY 4
  LIMIT 60
$$;

REVOKE ALL ON FUNCTION public.geo_zone_summary(double precision, double precision, integer[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.geo_zone_points(double precision, double precision, integer[], integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.geo_zone_summary(double precision, double precision, integer[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.geo_zone_points(double precision, double precision, integer[], integer) TO service_role;

-- ── 4. Monday report ────────────────────────────────────────────────────────
-- run 0 is the Monday report; runs 1 and 2 are the refreshes the business asks for.
CREATE TABLE IF NOT EXISTS public.tenant_week_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  run smallint NOT NULL CHECK (run BETWEEN 0 AND 2),
  kind text NOT NULL CHECK (kind IN ('complete', 'numbers')),
  status text NOT NULL DEFAULT 'building' CHECK (status IN ('building', 'ready', 'failed')),
  payload jsonb,
  task_done_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  ready_at timestamptz,
  UNIQUE (tenant_id, week_start, run)
);
CREATE INDEX IF NOT EXISTS tenant_week_reports_latest_idx ON public.tenant_week_reports (tenant_id, week_start DESC, run DESC);
ALTER TABLE public.tenant_week_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_week_reports FROM anon, authenticated;

-- A stuck build (timeout, crash) is retried after 10 minutes instead of blocking the slot.
CREATE OR REPLACE FUNCTION public.week_report_claim(
  p_tenant_id uuid,
  p_week_start date,
  p_auto boolean,
  p_actor_id uuid DEFAULT NULL
)
RETURNS TABLE (id uuid, run smallint, kind text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row tenant_week_reports;
  v_run smallint;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('week_report:' || p_tenant_id::text || ':' || p_week_start::text));

  IF p_auto THEN
    SELECT * INTO v_row FROM tenant_week_reports r WHERE r.tenant_id = p_tenant_id AND r.week_start = p_week_start AND r.run = 0;
    IF FOUND THEN
      IF v_row.status = 'ready' OR (v_row.status = 'building' AND v_row.created_at > now() - interval '10 minutes') THEN
        RETURN;
      END IF;
      UPDATE tenant_week_reports r SET status = 'building', created_at = now(), payload = NULL WHERE r.id = v_row.id;
      RETURN QUERY SELECT v_row.id, v_row.run, v_row.kind;
      RETURN;
    END IF;
    INSERT INTO tenant_week_reports (tenant_id, week_start, run, kind) VALUES (p_tenant_id, p_week_start, 0, 'complete')
    RETURNING * INTO v_row;
    RETURN QUERY SELECT v_row.id, v_row.run, v_row.kind;
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM tenant_week_reports r
    WHERE r.tenant_id = p_tenant_id AND r.week_start = p_week_start AND r.status = 'building' AND r.created_at > now() - interval '10 minutes'
  ) THEN
    RAISE EXCEPTION 'WEEK_REPORT_BUSY';
  END IF;

  -- A failed refresh frees its slot.
  SELECT * INTO v_row FROM tenant_week_reports r
  WHERE r.tenant_id = p_tenant_id AND r.week_start = p_week_start AND r.run > 0 AND r.status <> 'ready'
  ORDER BY r.run LIMIT 1;
  IF FOUND THEN
    UPDATE tenant_week_reports r SET status = 'building', created_at = now(), payload = NULL, created_by = p_actor_id WHERE r.id = v_row.id;
    RETURN QUERY SELECT v_row.id, v_row.run, v_row.kind;
    RETURN;
  END IF;

  SELECT coalesce(max(r.run), 0) + 1 INTO v_run FROM tenant_week_reports r
  WHERE r.tenant_id = p_tenant_id AND r.week_start = p_week_start AND r.run > 0;
  IF v_run > 2 THEN
    RAISE EXCEPTION 'WEEK_REPORT_LIMIT';
  END IF;
  INSERT INTO tenant_week_reports (tenant_id, week_start, run, kind, created_by)
  VALUES (p_tenant_id, p_week_start, v_run, CASE WHEN v_run = 1 THEN 'complete' ELSE 'numbers' END, p_actor_id)
  RETURNING * INTO v_row;
  RETURN QUERY SELECT v_row.id, v_row.run, v_row.kind;
END;
$$;
REVOKE ALL ON FUNCTION public.week_report_claim(uuid, date, boolean, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.week_report_claim(uuid, date, boolean, uuid) TO service_role;

-- Monthly costs the business tells us, for its daily minimum.
CREATE TABLE IF NOT EXISTS public.tenant_expenses (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  monthly_fixed numeric(12, 2) NOT NULL CHECK (monthly_fixed >= 0 AND monthly_fixed <= 10000000),
  cost_ratio numeric(5, 4) NOT NULL CHECK (cost_ratio >= 0 AND cost_ratio < 1),
  open_days smallint NOT NULL CHECK (open_days BETWEEN 1 AND 31),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tenant_expenses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_expenses FROM anon, authenticated;

-- Google only lets us keep place ids: enough to know which places are new next week.
CREATE TABLE IF NOT EXISTS public.tenant_zone_watch (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  place_ids text[] NOT NULL DEFAULT '{}',
  checked_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tenant_zone_watch ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_zone_watch FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.user_notice_dismissals (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  notice_key text NOT NULL CHECK (char_length(notice_key) BETWEEN 1 AND 60),
  dismissed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, notice_key)
);
ALTER TABLE public.user_notice_dismissals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_notice_dismissals FROM anon, authenticated;

-- One row per paid call, so the real cost per report can be measured.
CREATE TABLE IF NOT EXISTS public.ai_usage_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  operation text NOT NULL,
  provider text NOT NULL,
  units integer NOT NULL DEFAULT 1,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  cost_usd numeric(10, 6) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_usage_events_day_idx ON public.ai_usage_events (created_at);
ALTER TABLE public.ai_usage_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage_events FROM anon, authenticated;

-- ── 5. Monday tick ──────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION public.week_report_cron_tick()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_url text;
  v_secret text;
BEGIN
  SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'week_report_cron_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'week_report_cron_secret';
  IF v_url IS NULL OR v_secret IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN net.http_post(
    url := v_url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    timeout_milliseconds := 55000
  );
END;
$$;
REVOKE ALL ON FUNCTION public.week_report_cron_tick() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.week_report_cron_tick() TO service_role;
