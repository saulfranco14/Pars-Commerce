-- Launch rule: a zone may open with fewer businesses than the full mix of 25.
-- NULL keeps the full mix; a number asks for that many published businesses of any giro.
ALTER TABLE public.delivery_zones
  ADD COLUMN min_businesses integer CHECK (min_businesses IS NULL OR min_businesses BETWEEN 1 AND 100);
