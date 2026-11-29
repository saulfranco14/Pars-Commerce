-- The zone summary read every business within 2 km (about 22,700 rows in Chimalhuacán) scattered over
-- thousands of pages, and timed out in production. Now:
--   1. All businesses are read only within 500 m; the 2 km counts read the same giro only.
--   2. The index carries lat, lng and workers, and the table is stored in cell order.
-- Reverse: supabase/snippets/geo_zone_speed_rollback.sql

CREATE INDEX IF NOT EXISTS geo_businesses_cell_cover_idx ON public.geo_businesses (cell, scian) INCLUDE (lat, lng, workers);
DROP INDEX IF EXISTS public.geo_businesses_cell_idx;
CLUSTER public.geo_businesses USING geo_businesses_cell_cover_idx;
ANALYZE public.geo_businesses;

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
  WITH around AS (
    SELECT b.workers, geo_distance_m(p_lat, p_lng, b.lat, b.lng) AS d
    FROM geo_businesses b
    WHERE b.cell = ANY (geo_cells(p_lat, p_lng, 500))
  ),
  same AS (
    SELECT geo_distance_m(p_lat, p_lng, b.lat, b.lng) AS d
    FROM geo_businesses b
    WHERE b.cell = ANY (geo_cells(p_lat, p_lng, 2000))
      AND b.scian = ANY (p_scian)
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
    'same500', (SELECT count(*) FROM same WHERE d <= 500 AND d > 15),
    'same1000', (SELECT count(*) FROM same WHERE d <= 1000 AND d > 15),
    'same2000', (SELECT count(*) FROM same WHERE d <= 2000 AND d > 15),
    'nearestM', (SELECT round(min(d))::integer FROM same WHERE d > 15),
    'businesses500', (SELECT count(*) FROM around WHERE d <= 500),
    'workers500', (SELECT coalesce(sum(workers), 0) FROM around WHERE d <= 500),
    'people500', (SELECT round(people) FROM people WHERE radius = 500),
    'people1000', (SELECT round(people) FROM people WHERE radius = 1000),
    'kids500', (SELECT round(kids) FROM people WHERE radius = 500),
    'youth500', (SELECT round(youth) FROM people WHERE radius = 500),
    'seniors500', (SELECT round(seniors) FROM people WHERE radius = 500),
    'women500', (SELECT round(women) FROM people WHERE radius = 500),
    'homes500', (SELECT round(homes) FROM people WHERE radius = 500),
    'attractors', coalesce((
      SELECT jsonb_agg(jsonb_build_object('kind', n.kind, 'name', n.name, 'size', n.size, 'distanceM', n.d) ORDER BY n.d)
      FROM (SELECT * FROM near WHERE d <= 800 ORDER BY d LIMIT 12) n
    ), '[]'::jsonb)
  )
$$;
REVOKE ALL ON FUNCTION public.geo_zone_summary(double precision, double precision, integer[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.geo_zone_summary(double precision, double precision, integer[]) TO service_role;
