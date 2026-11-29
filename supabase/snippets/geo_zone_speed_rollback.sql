-- Reverts 20261129000003_geo_zone_speed.sql: the original index and zone summary (row order is left as is).
BEGIN;
CREATE INDEX IF NOT EXISTS geo_businesses_cell_idx ON public.geo_businesses (cell, scian);
DROP INDEX IF EXISTS public.geo_businesses_cell_cover_idx;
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
REVOKE ALL ON FUNCTION public.geo_zone_summary(double precision, double precision, integer[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.geo_zone_summary(double precision, double precision, integer[]) TO service_role;
COMMIT;
