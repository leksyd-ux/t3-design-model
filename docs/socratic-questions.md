# Socratic Questionnaire — T3 (`t3-design-model`)

> Tech Stack & Domain: Ride-hailing platform (riders request, nearby drivers accept), PostgreSQL 16 with PostGIS, REST API, WebSockets for live location streaming and driver dispatch, Currency NGN (minor units: Kobo).

---

## 0. Scope — product, users, five actions (T3-R01)

### 1. What is the confirmed product, and what problem does it solve?
A ride-hailing application where riders request point-to-point transportation from pickup (A) to dropoff (B), and available nearby drivers match and fulfill the trip. It eliminates the friction of informal street hailing: no price haggling, no waiting on the road without arrival information, and provides an immutable audit trail of every trip for passenger safety, driver earnings transparency, and dispute resolution.

### 2. Who are the users, what does each need, and why does that need change the model?
- **Rider:** Needs to get a ride quickly, know the estimated fare upfront, and see the driver approaching live on a map. *Model impact:* Drives fare and route snapshots, active ride exclusivity constraints, and real-time location streaming.
- **Driver:** Needs to receive nearby ride requests, get routed reliably, and get paid correctly without payment clawbacks. *Model impact:* Drives geospatial location indexing, driver availability state, and a race-safe single-statement acceptance mechanism.
- **Admin:** Needs to verify driver licenses and vehicle roadworthiness, handle payment disputes, and audit rides. *Model impact:* Drives soft-delete policies, role-based checks, and immutable transaction audit logs.

### 3. What are the five key actions? For each: actor, action, expected outcome.

| # | Actor | Action | Expected Outcome |
|---|---|---|---|
| 1 | Rider | Request a ride (pickup and dropoff coordinates/addresses) | Ride created in `requested` status with an upfront fare estimate; rider enters dispatch pool |
| 2 | Driver | Go online and stream location updates | Driver location persisted and indexed; driver becomes discoverable for nearby dispatches |
| 3 | Driver | Accept a ride request | Atomic assignment of exactly one driver/vehicle to the ride; rider notified; status becomes `accepted` |
| 4 | Driver | Progress the trip lifecycle (`arrived` → `started` → `completed`) | Valid transitions recorded; GPS timestamps saved; final fare calculated and payment captured |
| 5 | Rider | Track the ride live / view past ride history | Live driver location coordinates streamed during active trip, or paginated reverse-chronological trip history |

---

## 1. Entity list (T3-R02)

1. **User:** Any registered account holder on the platform.
   - *ID:* `id UUID PK DEFAULT gen_random_uuid()`
   - *Fields:* `phone TEXT NOT NULL UNIQUE`, `name TEXT NOT NULL`, `role TEXT NOT NULL CHECK (role IN ('rider', 'driver', 'admin'))`, `password_hash TEXT NOT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `deleted_at TIMESTAMPTZ`
   - *Relationships:* 1:1 with `driver_profiles` (for drivers); 1:N with `rides` as rider.
2. **DriverProfile:** Specific operational data for drivers.
   - *ID:* `user_id UUID PK FK REFERENCES users(id)`
   - *Fields:* `licence_no TEXT NOT NULL UNIQUE`, `verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'approved', 'rejected', 'suspended'))`, `is_online BOOLEAN NOT NULL DEFAULT false`, `location GEOGRAPHY(Point, 4326) NULL`, `location_updated_at TIMESTAMPTZ`, `rating_avg NUMERIC(3,2) NOT NULL DEFAULT 5.00 CHECK (rating_avg >= 1.00 AND rating_avg <= 5.00)`, `rating_count INT NOT NULL DEFAULT 0 CHECK (rating_count >= 0)`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `deleted_at TIMESTAMPTZ`
   - *Relationships:* 1:N with `rides` as driver; M:N with `vehicles` via `driver_vehicles`.
3. **Vehicle:** A registered motor vehicle approved for service.
   - *ID:* `id UUID PK DEFAULT gen_random_uuid()`
   - *Fields:* `plate TEXT NOT NULL UNIQUE`, `make TEXT NOT NULL`, `model TEXT NOT NULL`, `colour TEXT NOT NULL`, `seats INT NOT NULL CHECK (seats > 0)`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `deleted_at TIMESTAMPTZ`
   - *Relationships:* M:N with `driver_profiles` via `driver_vehicles`; 1:N with `rides`.
4. **DriverVehicle (Join Table):** Tracks which drivers are authorized to operate which vehicles across shifts.
   - *ID:* Composite PK `(driver_id, vehicle_id)` or `id UUID PK`
   - *Fields:* `driver_id UUID NOT NULL FK REFERENCES driver_profiles(user_id)`, `vehicle_id UUID NOT NULL FK REFERENCES vehicles(id)`, `is_active BOOLEAN NOT NULL DEFAULT true`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
   - *Relationships:* Resolves M:N between `driver_profiles` and `vehicles`.
5. **Ride:** Core transactional trip record and state machine lifecycle.
   - *ID:* `id UUID PK DEFAULT gen_random_uuid()`
   - *Fields:* `rider_id UUID NOT NULL FK REFERENCES users(id)`, `driver_id UUID NULL FK REFERENCES driver_profiles(user_id)`, `vehicle_id UUID NULL FK REFERENCES vehicles(id)`, `status TEXT NOT NULL CHECK (status IN ('requested', 'accepted', 'driver_arrived', 'in_progress', 'completed', 'cancelled'))`, `pickup_point GEOGRAPHY(Point, 4326) NOT NULL`, `dropoff_point GEOGRAPHY(Point, 4326) NOT NULL`, `pickup_address TEXT NOT NULL`, `dropoff_address TEXT NOT NULL`, `fare_estimate_minor BIGINT NOT NULL CHECK (fare_estimate_minor >= 0)`, `fare_final_minor BIGINT NULL CHECK (fare_final_minor >= 0)`, `currency CHAR(3) NOT NULL DEFAULT 'NGN'`, `idempotency_key TEXT NOT NULL`, `requested_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `accepted_at TIMESTAMPTZ`, `started_at TIMESTAMPTZ`, `completed_at TIMESTAMPTZ`, `cancelled_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`
   - *Relationships:* N:1 with `users` (rider), N:1 with `driver_profiles`, N:1 with `vehicles`, 1:N with `payments`, 1:N with `ratings`.
6. **Payment:** Financial settlement transaction for a completed or cancelled ride.
   - *ID:* `id UUID PK DEFAULT gen_random_uuid()`
   - *Fields:* `ride_id UUID NOT NULL FK REFERENCES rides(id)`, `amount_minor BIGINT NOT NULL CHECK (amount_minor > 0)`, `currency CHAR(3) NOT NULL DEFAULT 'NGN'`, `method TEXT NOT NULL CHECK (method IN ('card', 'cash', 'wallet'))`, `provider_ref TEXT NOT NULL UNIQUE`, `status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded'))`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`
   - *Relationships:* N:1 with `rides`.
7. **Rating:** Post-trip review submitted by rider or driver.
   - *ID:* `id UUID PK DEFAULT gen_random_uuid()`
   - *Fields:* `ride_id UUID NOT NULL FK REFERENCES rides(id)`, `rater_id UUID NOT NULL FK REFERENCES users(id)`, `ratee_id UUID NOT NULL FK REFERENCES users(id)`, `score SMALLINT NOT NULL CHECK (score >= 1 AND score <= 5)`, `comment TEXT`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
   - *Relationships:* N:1 with `rides`.

### Which pairs are many-to-many, and what join table did you choose for each?
- **Driver ↔ Vehicle:** Many-to-Many resolved through `driver_vehicles`. This reflects real fleet operations where drivers switch cars across shifts, and vehicle owners share a car across morning and night shift drivers.

---

## 2. Seven hard questions (T3-R04–T3-R10)

### 2.1 Normalisation and two justified denormalisations (T3-R04)

1. **Where does each fact live as its single source of truth?**
   - Core identity and credentials live in `users`.
   - Driver credentials, verification status, and live GPS position live in `driver_profiles`.
   - Automobile specifications live in `vehicles`.
   - Trip trajectory, lifecycle state, and addresses live in `rides`.
   - Financial transactions live in `payments`.
   - Review scores live in `ratings`.

2. **Which two facts will you deliberately duplicate, and in which tables?**
   - **Fact 1:** `driver_profiles.rating_avg` and `driver_profiles.rating_count` (aggregated summary derived from `ratings`).
   - **Fact 2:** `rides.pickup_address`, `rides.dropoff_address`, and `rides.fare_final_minor` (frozen snapshot of what the passenger saw and was billed).

3. **For each duplicate: what does it buy you, and what alternative did you reject?**
   - **Driver Rating Average Snapshot:**
     - *Benefit:* Reading the driver's running rating on dispatch matching or driver profile cards becomes a single `O(1)` row read, rather than executing expensive `AVG()` and `COUNT()` scans across thousands of past rating rows on every dispatch tick.
     - *Rejected Alternative:* Computing `AVG(score)` dynamically on every driver match, which creates extreme database I/O bottlenecks under high concurrency.
   - **Ride Address and Fare Snapshot:**
     - *Benefit:* Preserves immutable historical truth for legal receipts, tax reporting, and dispute resolution. Dynamic pricing rules (surge multipliers, base rates, per-minute fees) fluctuate continuously over time; the fare captured at trip completion must never mutate.
     - *Rejected Alternative:* Recalculating the fare dynamically from current pricing tables, which would silently rewrite past financial records.

---

### 2.2 Money (T3-R05)

1. **What exact storage rule will you use for amounts and currency?**
   Store all financial amounts as signed 64-bit integers (`BIGINT`) representing whole minor units (Kobo for NGN, Cents for USD). Store the currency code alongside in an ISO 4217 3-character column (`CHAR(3)`). Never use decimal or floating-point types.

2. **Which columns does it apply to, and what constraint enforces it?**
   - `rides.fare_estimate_minor BIGINT NOT NULL CHECK (fare_estimate_minor >= 0)`
   - `rides.fare_final_minor BIGINT NULL CHECK (fare_final_minor >= 0)`
   - `payments.amount_minor BIGINT NOT NULL CHECK (amount_minor > 0)`
   - `currency CHAR(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$')`

3. **Why did you reject decimals or floats?**
   Floats inherently drift due to IEEE 754 binary representation issues (e.g. `0.1 + 0.2 = 0.30000000000000004`), which compounds when applying surge multipliers or splitting driver/platform payouts. While SQL `DECIMAL` is exact in the database engine, values passing through JSON payloads into JavaScript runtimes parse as floats unless cumbersome string wrappers are maintained. Integers are clean, exact, and portable across all drivers and languages.

---

### 2.3 State machine (T3-R06)

1. **Which entity has the lifecycle, and what are all its statuses?**
   The `rides` entity governs the lifecycle with statuses: `requested`, `accepted`, `driver_arrived`, `in_progress`, `completed`, `cancelled`.

2. **Which transitions are allowed?**
   - `requested` → `accepted` (driver claims trip)
   - `requested` → `cancelled` (rider cancels before match)
   - `accepted` → `driver_arrived` (driver reaches pickup point)
   - `accepted` → `cancelled` (rider or driver cancels with potential fee)
   - `driver_arrived` → `in_progress` (passenger boards, trip commences)
   - `driver_arrived` → `cancelled` (no-show after timeout)
   - `in_progress` → `completed` (passenger dropped off, payment settled)

3. **Name one non-obvious forbidden transition.**
   - `in_progress` → `cancelled`: Once a trip is active and the vehicle is in motion with the rider inside, the ride cannot be cancelled. It must be driven to a stop and `completed`; any fare dispute is handled as an administrative adjustment. This stops fraudulent riders from cancelling mid-ride to escape payment.
   - `accepted` → `in_progress`: Bypassing `driver_arrived` is strictly forbidden to prevent drivers from starting trips before physically reaching the passenger.
   - Terminal states `completed` and `cancelled` cannot transition to any other status.

4. **What mechanism enforces it, and where does that mechanism live?**
   - Database level: A PostgreSQL `BEFORE UPDATE OF status ON rides` trigger checks `(OLD.status, NEW.status)` against the allowed matrix and aborts with an exception on illegal jumps.
   - Concurrency Race-Safety: Driver claim uses an atomic conditional update:
     `UPDATE rides SET driver_id = $1, status = 'accepted', accepted_at = now() WHERE id = $2 AND status = 'requested';`
     This guarantees exactly one driver wins the dispatch, returning 0 rows to all competing drivers.
   - Application level: Service layer checks state transitions to return user-friendly 409 conflict responses.

---

### 2.4 Time and delete policy (T3-R07)

1. **Which audit/time columns exist on each entity?**
   - All tables: `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
   - Mutable tables: `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
   - Rides table: `requested_at`, `accepted_at`, `started_at`, `completed_at`, `cancelled_at`.
   - Driver profile: `location_updated_at`.
   - Soft-deleted tables: `deleted_at TIMESTAMPTZ`.

2. **Which entities are soft-deleted and which are hard-deleted?**
   - **Soft-deleted:** `users`, `driver_profiles`, `vehicles`.
   - **Hard-deleted:** Ephemeral temporary records only (e.g., expired verification tokens, auth session pins).
   - **Never deleted (Immutable Ledger):** `rides`, `payments`, `ratings`.

3. **Give the compliance/audit reason for each choice.**
   - `rides` and `payments` must be retained indefinitely to comply with tax laws, financial anti-fraud auditing, and safety/law-enforcement investigation requirements.
   - `users`, `drivers`, and `vehicles` are soft-deleted to maintain foreign key integrity on historical trips; GDPR/NDPR "Right to Erasure" compliance is handled by nullifying/anonymizing personal fields (name, phone, license plate) while retaining the UUID and financial records.

---

### 2.5 Generated identifiers (T3-R08)

1. **What generated-ID strategy did you choose?**
   UUID primary keys generated server-side using `gen_random_uuid()` (or UUIDv7 for time-ordered index locality).

2. **What security risk does it prevent?**
   Prevents sequential ID enumeration and IDOR attacks. Competitors or malicious users cannot query sequential paths like `GET /rides/1043`, `GET /rides/1044` to harvest trip histories, scrape rider travel patterns, or deduce daily platform trip volumes.

---

### 2.6 Constraints and impossible states (T3-R09)

| Table | Constraint | Invalid State Made Impossible |
|---|---|---|
| `users` | `UNIQUE(phone)`, `CHECK (role IN ('rider', 'driver', 'admin'))` | Duplicate accounts on one phone number; invalid role assignment |
| `driver_profiles` | `UNIQUE(licence_no)`, `CHECK (rating_avg BETWEEN 1.00 AND 5.00)` | Two drivers sharing one license number; rating out-of-bounds |
| `vehicles` | `UNIQUE(plate)`, `CHECK (seats > 0)` | Duplicate vehicle registrations; zero or negative seating capacity |
| `driver_vehicles` | `PRIMARY KEY (driver_id, vehicle_id)`, `FK driver_id, vehicle_id` | Duplicate driver-vehicle assignments; ghost vehicle assignments |
| `rides` | `CHECK ((status = 'requested' AND driver_id IS NULL) OR (status != 'requested' AND driver_id IS NOT NULL))` | Accepted ride without an assigned driver; requested ride with an assigned driver |
| `rides` | `UNIQUE (rider_id, idempotency_key)` | Duplicate ride requests created by network retries or client double-taps |
| `rides` | `Partial UNIQUE (rider_id) WHERE status IN ('requested', 'accepted', 'driver_arrived', 'in_progress')` | Rider requesting or holding two concurrent active rides |
| `rides` | `Partial UNIQUE (driver_id) WHERE status IN ('accepted', 'driver_arrived', 'in_progress')` | Driver accepting multiple simultaneous trips |
| `payments` | `UNIQUE (provider_ref)`, `CHECK (amount_minor > 0)` | Recording the same payment transaction twice; zero or negative charges |
| `ratings` | `UNIQUE (ride_id, rater_id)`, `CHECK (score BETWEEN 1 AND 5)` | Submitting multiple ratings for one ride; rating score of 0 or > 5 |

---

### 2.7 Indexes per named query (T3-R10)

1. **Name the five queries behind the five key actions:**
   - **Q1:** Find nearby online approved drivers for a pickup point.
   - **Q2:** Driver periodic location update (ping).
   - **Q3:** Open ride dispatch pool / driver claim query.
   - **Q4:** Advance ride status / driver's current trip lookup.
   - **Q5:** Rider's trip history and current active ride lookup.

2. **For each: columns and order, partial or full, and why it serves that query:**
   - **Q1 Index:** `CREATE INDEX idx_drivers_online_location ON driver_profiles USING GIST (location) WHERE is_online = true AND verification_status = 'approved' AND deleted_at IS NULL;`
     - *Why:* Partial spatial GiST index on approved, online drivers. Speeds up k-nearest-neighbors (k-NN) distance queries (`<->` operator) without scanning offline or unverified drivers.
   - **Q2 Index:** Primary key index on `driver_profiles (user_id)` for single-row updates. No extra index on `location_updated_at` to avoid write bloat.
   - **Q3 Index:** `CREATE INDEX idx_rides_dispatch_pool ON rides (requested_at ASC) WHERE status = 'requested';`
     - *Why:* Partial index covering only open requests waiting for matching. Excludes 99%+ of past completed trips, ensuring fast dispatch scans in RAM.
   - **Q4 Index:** `CREATE UNIQUE INDEX idx_rides_active_driver ON rides (driver_id) WHERE status IN ('accepted', 'driver_arrived', 'in_progress');`
     - *Why:* Partial unique index that acts as a lookup for the driver's single ongoing trip while enforcing concurrency safety.
   - **Q5 Index:** `CREATE INDEX idx_rides_rider_history ON rides (rider_id, requested_at DESC);`
     - *Why:* Serves reverse-chronological pagination of rider trip history without memory sorting. Paired with `idx_rides_active_rider` for immediate active trip checks.

3. **What did you deliberately not index, and why?**
   - Did not index `status` alone (low cardinality).
   - Did not index `ratings.comment` or `payments.status`.
   - Did not index `location_updated_at` on `driver_profiles`. Location updates occur every few seconds across thousands of drivers; keeping indexes minimal on this table prevents write throughput degradation and WAL saturation.

---

## 3. Contracts and analysis (T3-R11–T3-R14)

### 1. What are the five endpoint contracts: method, path, request, response, errors, idempotency?

| Endpoint | Method & Path | Request | Success Response | Error Codes | Idempotency |
|---|---|---|---|---|---|
| **Action 1** | `POST /api/v1/rides` | Body: `{ pickup: { lat, lng, address }, dropoff: { lat, lng, address } }`, Header: `Idempotency-Key` | `201 Created` `{ data: { id, status: "requested", fare_estimate_minor, currency } }` | `400 INVALID_COORDINATES`, `401 UNAUTHORIZED`, `409 ACTIVE_RIDE_EXISTS`, `422 VALIDATION_FAILED` | Idempotent via `Idempotency-Key` + DB unique index |
| **Action 2** | `PUT /api/v1/drivers/me/location` | Body: `{ lat, lng, is_online: true }` | `204 No Content` | `400 INVALID_COORDINATES`, `401 UNAUTHORIZED`, `403 NOT_AN_APPROVED_DRIVER` | Naturally idempotent (last write wins) |
| **Action 3** | `POST /api/v1/rides/:id/accept` | Path parameter | `200 OK` `{ data: { id, status: "accepted", driver: { name, rating }, vehicle: { plate, model } } }` | `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 RIDE_ALREADY_TAKEN` | Idempotent for winning driver; 409 for competing drivers |
| **Action 4** | `PATCH /api/v1/rides/:id/status` | Body: `{ status: "driver_arrived" }` | `200 OK` `{ data: { id, status, updated_at } }` | `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 ILLEGAL_TRANSITION` | Idempotent (re-asserting current status returns 200 no-op) |
| **Action 5** | `GET /api/v1/rides/:id` | Path parameter | `200 OK` `{ data: { id, status, driver, vehicle, pickup, dropoff, fare } }` | `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND` | Safe / Idempotent (GET) |

- **Consistent Error Envelope:**
  ```json
  { "error": { "code": "RIDE_ALREADY_TAKEN", "message": "This ride has already been accepted by another driver" } }
  ```

### 2. What is the pagination/filter/sort rule for every list endpoint?
- Cursor pagination on `GET /api/v1/rides` using an opaque token encoded from `(requested_at, id)`.
- `limit` defaults to 20, clamped to a maximum of 50.
- Allowed query filters: `status`, `from_date`, `to_date`. Unknown query parameters return `400 INVALID_QUERY`.
- Explicit tie-breaker: `id` is always the second sort key to guarantee deterministic ordering across identical timestamps.

### 3. Which endpoint over-fetches, and what would the equivalent GraphQL query avoid?
- **Endpoint:** `GET /api/v1/rides/:id` over-fetches on rider tracking screens. It returns the entire ride record, driver audit timestamps, vehicle specs, and payment configuration (~2 KB) when the mobile map card only requires driver name, rating, vehicle plate, and current status.
- **GraphQL Alternative:**
  ```graphql
  query GetActiveRideStatus($rideId: ID!) {
    ride(id: $rideId) {
      status
      driver {
        name
        rating_avg
      }
      vehicle {
        plate
        colour
        model
      }
    }
  }
  ```
  *Avoidance:* Fetches only the required UI fields and avoids serializing unnecessary audit and coordinate history payloads over mobile cellular connections.

### 4. What decision did you make, and what specific trigger would change it?
- **Decision:** Use REST for v1. REST is robust, universally understood, easily cached at edge proxies, and has straightforward rate-limiting boundaries.
- **Trigger to switch:** Transition to GraphQL or a dedicated Backend-for-Frontend (BFF) when client telemetry indicates over 50% bandwidth wastage on spotty 3G/LTE mobile networks, or when distinct client platforms (Rider iOS/Android, Driver App, Dispatch Console, Apple Watch) require radically conflicting view models.

### 5. Which use case needs real-time updates: WebSockets or SSE, and why?
- **Use Case:** Live driver location streaming and dispatch matching.
- **Choice:** **WebSockets**.
- **Justification:** Ride-hailing dispatch is inherently **bidirectional** and requires high-frequency communication:
  1. Drivers push GPS coordinates upstream to the server every 3-5 seconds.
  2. The server pushes real-time dispatch invitations downstream to drivers.
  3. Drivers send acceptance responses back upstream instantly.
  While SSE is adequate for a rider-only receive-only map view, the core dispatch network requires full-duplex, low-overhead communication over a single TCP connection, making WebSockets the superior architectural choice.

---

## 4. Proof inputs (T3-R15–T3-R17)

### 1. Which database should be used? Confirm `DATABASE_URL` is set in `.env`.
PostgreSQL 16 with PostGIS extension enabled (`CREATE EXTENSION IF NOT EXISTS postgis;`). `DATABASE_URL` is configured in `t3-design-model/.env`.

### 2. Which five queries should the seed data make meaningful?
1. Geospatial radius query finding approved online drivers within 5km of a pickup coordinate (proves Q1 GiST index).
2. Frequent driver location pings updating `location` and `location_updated_at` (proves Q2 primary-key update).
3. Open dispatch pool query retrieving unassigned `requested` rides (proves Q3 partial index).
4. Trip advancement through state transitions (`requested` → `accepted` → `driver_arrived` → `in_progress` → `completed`) (proves Q4 active ride lookup).
5. Rider trip history query with multiple historical rides and one active ride (proves Q5 rider history index).

### 3. Which three invalid inserts should prove the constraints?
1. **Duplicate Active Ride for Rider:** Attempting to insert a second active ride (`status = 'requested'`) for a rider who already has a ride in `in_progress` → rejected with `unique_violation` (`23505`) on `idx_rides_active_rider`.
2. **Missing Driver on Accepted Ride:** Attempting to insert or transition a ride to `accepted` with a `NULL` `driver_id` → rejected with `check_violation` (`23514`).
3. **Invalid Rating Score:** Attempting to insert a rating with `score = 0` or `score = 6` → rejected with `check_violation` (`23514`).
