-- Q1 (heaviest #1): nearby online approved drivers within 5 km of pickup.
-- Numeric bounding box + haversine replaces PostGIS GEOGRAPHY for local proof.
SELECT 'Q1 nearby drivers' AS query_label;
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
WITH pickup AS (
  SELECT 6.5244::double precision AS lat, 3.3792::double precision AS lng
)
SELECT d.user_id, d.licence_no, d.latitude, d.longitude,
       (6371 * acos(least(1, greatest(-1,
         sin(radians(d.latitude)) * sin(radians(p.lat)) +
         cos(radians(d.latitude)) * cos(radians(p.lat)) *
         cos(radians(d.longitude - p.lng))
       )))) AS distance_km
FROM driver_profiles d
CROSS JOIN pickup p
WHERE d.is_online = true
  AND d.verification_status = 'approved'
  AND d.deleted_at IS NULL
  AND d.latitude BETWEEN p.lat - 0.045 AND p.lat + 0.045
  AND d.longitude BETWEEN p.lng - 0.045 AND p.lng + 0.045
ORDER BY distance_km
LIMIT 10;

-- Q2: driver location ping lookup by primary key.
SELECT 'Q2 driver location ping' AS query_label;
SELECT user_id, latitude, longitude, location_updated_at
FROM driver_profiles
WHERE user_id = (SELECT user_id FROM driver_profiles WHERE licence_no = 'DRV-001');

-- Q3: open dispatch pool, oldest requested ride first.
SELECT 'Q3 dispatch pool' AS query_label;
SELECT id, rider_id, pickup_address, fare_estimate_minor, requested_at
FROM rides
WHERE status = 'requested'
ORDER BY requested_at ASC
LIMIT 20;

-- Q4: driver's current active trip lookup (partial unique index).
SELECT 'Q4 active trip' AS query_label;
SELECT id, rider_id, status, started_at
FROM rides
WHERE driver_id = (SELECT user_id FROM driver_profiles WHERE licence_no = 'DRV-001')
  AND status IN ('accepted', 'driver_arrived', 'in_progress');

-- Q5 (heaviest #2): rider trip history, reverse chronological.
SELECT 'Q5 rider history' AS query_label;
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id, status, fare_final_minor, requested_at
FROM rides
WHERE rider_id = (SELECT id FROM users WHERE phone = '+2348010000001')
ORDER BY requested_at DESC, id DESC
LIMIT 20;
