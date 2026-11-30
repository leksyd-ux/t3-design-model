import pg from "pg";
import { config } from "../config/index.js";

const { Pool } = pg;

const LAGOS = { lat: 6.5244, lng: 3.3792 };

export async function seedDatabase(): Promise<void> {
  const pool = new Pool({ connectionString: config.DATABASE_URL });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(
      "TRUNCATE TABLE ratings, payments, rides, driver_vehicles, vehicles, driver_profiles, users CASCADE"
    );

    const admin = await client.query(
      `INSERT INTO users (phone, name, role, password_hash)
       VALUES ($1, $2, 'admin', $3) RETURNING id`,
      ["+2348000000000", "Platform Admin", "seed_hash"]
    );

    const riderIds: string[] = [];
    for (let i = 1; i <= 6; i += 1) {
      const res = await client.query(
        `INSERT INTO users (phone, name, role, password_hash)
         VALUES ($1, $2, 'rider', $3) RETURNING id`,
        [`+234801000000${i}`, `Rider ${i}`, "seed_hash"]
      );
      riderIds.push(res.rows[0].id as string);
    }

    const driverIds: string[] = [];
    const driverLocations = Array.from({ length: 60 }, (_, i) => ({
      lat: i === 0 ? LAGOS.lat : i === 1 ? LAGOS.lat + 0.001 : i === 2 ? LAGOS.lat + 0.3 : LAGOS.lat + ((i % 10) - 5) * 0.002,
      lng: i === 0 ? LAGOS.lng : i === 1 ? LAGOS.lng + 0.001 : i === 2 ? LAGOS.lng + 0.3 : LAGOS.lng + (Math.floor(i / 10) - 3) * 0.002,
      licence: `DRV-${String(i + 1).padStart(3, "0")}`,
    }));
    for (let i = 0; i < driverLocations.length; i += 1) {
      const user = await client.query(
        `INSERT INTO users (phone, name, role, password_hash)
         VALUES ($1, $2, 'driver', $3) RETURNING id`,
        [`+234802000000${i + 1}`, `Driver ${i + 1}`, "seed_hash"]
      );
      const driverId = user.rows[0].id as string;
      const location = driverLocations[i];
      await client.query(
        `INSERT INTO driver_profiles
           (user_id, licence_no, verification_status, is_online, latitude, longitude,
            location_updated_at, rating_avg, rating_count)
         VALUES ($1, $2, 'approved', $3, $4, $5, now(), $6, $7)`,
        [
          driverId,
          location.licence,
          i !== 2,
          location.lat,
          location.lng,
          i === 0 ? 4.9 : 4.7,
          i === 0 ? 120 : 80,
        ]
      );
      driverIds.push(driverId);
    }

    const vehicleIds: string[] = [];
    for (let i = 1; i <= 2; i += 1) {
      const res = await client.query(
        `INSERT INTO vehicles (plate, make, model, colour, seats)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [`LAG-${i}XYZ`, "Toyota", "Corolla", i === 1 ? "Black" : "White", 4]
      );
      vehicleIds.push(res.rows[0].id as string);
    }

    for (let i = 0; i < 2; i += 1) {
      await client.query(
        `INSERT INTO driver_vehicles (driver_id, vehicle_id, is_active)
         VALUES ($1, $2, true)`,
        [driverIds[i], vehicleIds[i]]
      );
    }

    const insertRide = async (input: {
      riderId: string;
      status: string;
      driverId: string | null;
      vehicleId: string | null;
      key: string;
      estimate: number;
      final: number | null;
      minutesAgo: number;
    }) => {
      const res = await client.query(
        `INSERT INTO rides
           (rider_id, driver_id, vehicle_id, status, pickup_lat, pickup_lng,
            dropoff_lat, dropoff_lng, pickup_address, dropoff_address,
            fare_estimate_minor, fare_final_minor, idempotency_key, requested_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, now() - ($14 || ' minutes')::interval)
         RETURNING id`,
        [
          input.riderId,
          input.driverId,
          input.vehicleId,
          input.status,
          LAGOS.lat,
          LAGOS.lng,
          LAGOS.lat + 0.05,
          LAGOS.lng + 0.05,
          "Pickup, Lagos",
          "Dropoff, Lagos",
          input.estimate,
          input.final,
          input.key,
          input.minutesAgo,
        ]
      );
      return res.rows[0].id as string;
    };

    const activeRideId = await insertRide({
      riderId: riderIds[0],
      status: "in_progress",
      driverId: driverIds[0],
      vehicleId: vehicleIds[0],
      key: "active-rider-1",
      estimate: 250000,
      final: null,
      minutesAgo: 12,
    });
    await client.query(
      "UPDATE rides SET accepted_at = now() - interval '11 minutes', started_at = now() - interval '10 minutes' WHERE id = $1",
      [activeRideId]
    );

    for (let i = 1; i <= 4; i += 1) {
      await insertRide({
        riderId: riderIds[i],
        status: "requested",
        driverId: null,
        vehicleId: null,
        key: `dispatch-${i}`,
        estimate: 180000 + i * 10000,
        final: null,
        minutesAgo: i,
      });
    }

    await insertRide({
      riderId: riderIds[5],
      status: "accepted",
      driverId: driverIds[1],
      vehicleId: vehicleIds[1],
      key: "accepted-driver-2",
      estimate: 320000,
      final: null,
      minutesAgo: 6,
    });

    const completedIds: string[] = [];
    for (let i = 0; i < 150; i += 1) {
      const id = await insertRide({
        riderId: riderIds[0],
        status: "completed",
        driverId: driverIds[i % 2],
        vehicleId: vehicleIds[i % 2],
        key: `history-${i}`,
        estimate: 150000 + i * 5000,
        final: 150000 + i * 5000,
        minutesAgo: 60 + i * 45,
      });
      completedIds.push(id);
    }

    await insertRide({
      riderId: riderIds[2],
      status: "cancelled",
      driverId: null,
      vehicleId: null,
      key: "cancelled-history",
      estimate: 90000,
      final: null,
      minutesAgo: 500,
    });

    for (const [index, rideId] of completedIds.entries()) {
      await client.query(
        `INSERT INTO payments (ride_id, amount_minor, method, provider_ref, status)
         VALUES ($1, $2, $3, $4, 'succeeded')`,
        [rideId, 150000 + index * 5000, index % 2 === 0 ? "card" : "wallet", `pay-seed-${index}`]
      );
      await client.query(
        `INSERT INTO ratings (ride_id, rater_id, ratee_id, score, comment)
         VALUES ($1, $2, $3, $4, $5)`,
        [rideId, riderIds[0], driverIds[index % 2], index % 2 === 0 ? 5 : 4, "seed rating"]
      );
    }

    await client.query("COMMIT");

    console.log(`Seeded admin=${admin.rows.length} riders=${riderIds.length} drivers=${driverIds.length}`);

    const tally = await pool.query<{ table_name: string; row_count: string }>(
      `SELECT 'users' AS table_name, count(*)::text AS row_count FROM users
       UNION ALL SELECT 'driver_profiles', count(*)::text FROM driver_profiles
       UNION ALL SELECT 'vehicles', count(*)::text FROM vehicles
       UNION ALL SELECT 'driver_vehicles', count(*)::text FROM driver_vehicles
       UNION ALL SELECT 'rides', count(*)::text FROM rides
       UNION ALL SELECT 'payments', count(*)::text FROM payments
       UNION ALL SELECT 'ratings', count(*)::text FROM ratings
       ORDER BY table_name`
    );
    for (const row of tally.rows) {
      console.log(`${row.table_name}=${row.row_count}`);
    }
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

if (process.argv[1]?.endsWith("seed.ts") || process.argv[1]?.endsWith("seed.js")) {
  void seedDatabase().catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  });
}
