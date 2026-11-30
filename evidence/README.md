# Evidence directory

This directory holds only real artifacts produced by commands that were actually run.

- `migration.log` — saved output of `npm run migrate` on 2026-11-26.
- `seed.log` — saved output of `npm run seed` on 2026-11-26.
- `explain-run.log` and `explain-plans.log` — saved output and generated plans from `npm run explain`.
- `invalid-inserts-run.log` and `invalid-inserts.log` — saved output and generated rejection log from `npm run test:invalid`.

Local limitation: the proof ran on PostgreSQL 15.19 because that is what is installed here, and PostGIS is unavailable. The generated SQL uses numeric `latitude`/`longitude` with a btree index and haversine distance instead of `GEOGRAPHY`/GiST. The questionnaire must be updated by the student if this fallback is kept.

Export finished diagrams here as PNG or SVG after the student approves the generated skeletons. Screenshots of constraint rejections must be captured from a real run. Do not hand-write logs, invent timestamps, copy output from another project, or commit fake screenshots. Redact secrets before saving anything.
