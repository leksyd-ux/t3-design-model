-- Invalid insert 1 - rider already has an active ride so the partial unique index rejects the second
INSERT INTO rides (rider_id, status, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng,
                   pickup_address, dropoff_address, fare_estimate_minor, idempotency_key)
SELECT id, 'requested', 6.5244, 3.3792, 6.5294, 3.3842, 'A', 'B', 100000, 'invalid-second-active'
FROM users WHERE phone = '+2348010000001';

-- Invalid insert 2 - accepted ride with no driver is rejected by the check constraint
INSERT INTO rides (rider_id, status, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng,
                   pickup_address, dropoff_address, fare_estimate_minor, idempotency_key)
SELECT id, 'accepted', 6.5244, 3.3792, 6.5294, 3.3842, 'A', 'B', 100000, 'invalid-accepted-no-driver'
FROM users WHERE phone = '+2348000000000';

-- Invalid insert 3 - rating score outside 1 to 5 is rejected by the check constraint
INSERT INTO ratings (ride_id, rater_id, ratee_id, score, comment)
SELECT r.id, u.id, dp.user_id, 0, 'invalid score'
FROM rides r
CROSS JOIN users u
CROSS JOIN driver_profiles dp
WHERE r.idempotency_key = 'history-0'
  AND u.phone = '+2348000000000'
  AND dp.licence_no = 'DRV-001';
