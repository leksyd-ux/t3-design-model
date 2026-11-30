-- 0001_schema.sql — ride-hailing model generated from the student's questionnaire
-- Local proof uses numeric latitude/longitude because PostGIS is unavailable.
-- The student must update README/DEFENCE/EXPLAIN to match this local fallback.

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('rider', 'driver', 'admin')),
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE driver_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id),
  licence_no TEXT NOT NULL UNIQUE,
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'approved', 'rejected', 'suspended')),
  is_online BOOLEAN NOT NULL DEFAULT false,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  location_updated_at TIMESTAMPTZ,
  rating_avg NUMERIC(3,2) NOT NULL DEFAULT 5.00
    CHECK (rating_avg >= 1.00 AND rating_avg <= 5.00),
  rating_count INTEGER NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plate TEXT NOT NULL UNIQUE,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  colour TEXT NOT NULL,
  seats INTEGER NOT NULL CHECK (seats > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE driver_vehicles (
  driver_id UUID NOT NULL REFERENCES driver_profiles(user_id),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (driver_id, vehicle_id)
);

CREATE TABLE rides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id UUID NOT NULL REFERENCES users(id),
  driver_id UUID REFERENCES driver_profiles(user_id),
  vehicle_id UUID REFERENCES vehicles(id),
  status TEXT NOT NULL CHECK (status IN
    ('requested', 'accepted', 'driver_arrived', 'in_progress', 'completed', 'cancelled')),
  pickup_lat DOUBLE PRECISION NOT NULL CHECK (pickup_lat BETWEEN -90 AND 90),
  pickup_lng DOUBLE PRECISION NOT NULL CHECK (pickup_lng BETWEEN -180 AND 180),
  dropoff_lat DOUBLE PRECISION NOT NULL CHECK (dropoff_lat BETWEEN -90 AND 90),
  dropoff_lng DOUBLE PRECISION NOT NULL CHECK (dropoff_lng BETWEEN -180 AND 180),
  pickup_address TEXT NOT NULL,
  dropoff_address TEXT NOT NULL,
  fare_estimate_minor BIGINT NOT NULL CHECK (fare_estimate_minor >= 0),
  fare_final_minor BIGINT CHECK (fare_final_minor >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'NGN' CHECK (currency ~ '^[A-Z]{3}$'),
  idempotency_key TEXT NOT NULL,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT rides_driver_status_ck CHECK (
    (status = 'requested' AND driver_id IS NULL)
    OR status = 'cancelled'
    OR driver_id IS NOT NULL
  ),
  CONSTRAINT rides_rider_idempotency_uq UNIQUE (rider_id, idempotency_key)
);

CREATE TABLE ride_status_transitions (
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  PRIMARY KEY (from_status, to_status)
);

INSERT INTO ride_status_transitions (from_status, to_status) VALUES
  ('requested', 'accepted'),
  ('requested', 'cancelled'),
  ('accepted', 'driver_arrived'),
  ('accepted', 'cancelled'),
  ('driver_arrived', 'in_progress'),
  ('driver_arrived', 'cancelled'),
  ('in_progress', 'completed');

CREATE OR REPLACE FUNCTION enforce_ride_transition() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT EXISTS (
      SELECT 1 FROM ride_status_transitions
      WHERE from_status = OLD.status AND to_status = NEW.status
    ) THEN
      RAISE EXCEPTION 'ILLEGAL_TRANSITION: % -> %', OLD.status, NEW.status
        USING ERRCODE = '23514';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_ride_status_transition
BEFORE UPDATE OF status ON rides
FOR EACH ROW EXECUTE FUNCTION enforce_ride_transition();

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_driver_profiles_updated_at BEFORE UPDATE ON driver_profiles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_vehicles_updated_at BEFORE UPDATE ON vehicles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID NOT NULL REFERENCES rides(id),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency CHAR(3) NOT NULL DEFAULT 'NGN' CHECK (currency ~ '^[A-Z]{3}$'),
  method TEXT NOT NULL CHECK (method IN ('card', 'cash', 'wallet')),
  provider_ref TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_payments_updated_at BEFORE UPDATE ON payments
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID NOT NULL REFERENCES rides(id),
  rater_id UUID NOT NULL REFERENCES users(id),
  ratee_id UUID NOT NULL REFERENCES users(id),
  score SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ratings_ride_rater_uq UNIQUE (ride_id, rater_id)
);

CREATE INDEX idx_drivers_location
  ON driver_profiles (latitude, longitude)
  WHERE is_online = true AND verification_status = 'approved' AND deleted_at IS NULL;

CREATE INDEX idx_rides_dispatch_pool
  ON rides (requested_at ASC)
  WHERE status = 'requested';

CREATE UNIQUE INDEX idx_rides_active_rider
  ON rides (rider_id)
  WHERE status IN ('requested', 'accepted', 'driver_arrived', 'in_progress');

CREATE UNIQUE INDEX idx_rides_active_driver
  ON rides (driver_id)
  WHERE driver_id IS NOT NULL AND status IN ('accepted', 'driver_arrived', 'in_progress');

CREATE INDEX idx_rides_rider_history
  ON rides (rider_id, requested_at DESC);
