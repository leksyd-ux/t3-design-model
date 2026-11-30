import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

function read(relativePath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
}

describe("T3 ride-hailing artifacts", () => {
  it("keeps ten README sections, the TOC and the conventions box", () => {
    const readme = read("README.md");
    for (let index = 1; index <= 10; index += 1) {
      expect(readme).toContain(`## ${index}. `);
    }
    expect(readme).toContain("## Table of contents");
    expect(readme).toContain("## Conventions box");
    expect(readme).toContain("docs/socratic-questions.md");
  });

  it("keeps four empty defence answer blocks", () => {
    const defence = read("DEFENCE.md");
    expect(defence.match(/^## \d+\. /gm)).toHaveLength(4);
    expect(defence.match(/^### Answer \(STUDENT TODO\)$/gm)).toHaveLength(4);
    for (const block of defence.split(/^### Answer \(STUDENT TODO\)\s*$/m).slice(1)) {
      expect(block.split(/^---$/m)[0].trim()).toBe("");
    }
  });

  it("creates the seven ride-hailing tables, constraints, trigger and indexes", () => {
    const sql = read("migrations/0001_schema.sql");
    for (const table of [
      "users",
      "driver_profiles",
      "vehicles",
      "driver_vehicles",
      "rides",
      "payments",
      "ratings",
    ]) {
      expect(sql).toContain(`CREATE TABLE ${table} (`);
    }
    expect(sql).toContain("gen_random_uuid()");
    expect(sql).toContain("CONSTRAINT rides_rider_idempotency_uq UNIQUE");
    expect(sql).toContain("CREATE UNIQUE INDEX idx_rides_active_rider");
    expect(sql).toContain("CREATE UNIQUE INDEX idx_rides_active_driver");
    expect(sql).toContain("CREATE TRIGGER trg_ride_status_transition");
    expect(sql).toContain("latitude DOUBLE PRECISION");
    expect(sql).toContain("longitude DOUBLE PRECISION");
    expect(sql).not.toContain("GEOGRAPHY(");
  });

  it("defines five named queries with two EXPLAIN ANALYZE runs", () => {
    const explain = read("scripts/explain.sql");
    for (let index = 1; index <= 5; index += 1) {
      expect(explain).toContain(`Q${index}`);
    }
    expect(explain.match(/EXPLAIN \(ANALYZE, BUFFERS, FORMAT TEXT\)/g)).toHaveLength(2);
    expect(explain).toContain("distance_km");
    expect(explain).toContain("ORDER BY requested_at DESC, id DESC");
  });

  it("defines exactly three invalid inserts", () => {
    const invalid = read("scripts/invalid-inserts.sql");
    const statements = invalid
      .split(";")
      .filter((chunk) => chunk.replace(/--.*$/gm, "").trim().length > 0);
    expect(statements).toHaveLength(3);
    expect(invalid).toContain("invalid-second-active");
    expect(invalid).toContain("invalid-accepted-no-driver");
    expect(invalid).toContain("score");
  });

  it("keeps diagrams with palette, legend and labelled forbidden transitions", () => {
    const er = read("diagrams/er-diagram.mmd");
    const state = read("diagrams/trip-state-machine.mmd");
    expect(er).toContain("erDiagram");
    expect(er).toContain("#EAEEFC");
    expect(er).toContain("Legend:");
    expect(er).toContain("driver_vehicles");
    expect(state).toContain("stateDiagram-v2");
    expect(state).toContain("#B42318");
    expect(state).toContain("Legend:");
    expect(state.match(/FORBIDDEN — BEFORE UPDATE OF status ON rides trigger/g)?.length).toBeGreaterThanOrEqual(3);
    expect(state).toContain("-.->");
  });

  it("keeps the six-column evidence header and real proof where work was run", () => {
    const evidence = read("EVIDENCE.md");
    expect(evidence).toContain("| Requirement | What it proves | Proof | Command to produce | Date | Produced by |");
    const filled = new Set(["T3-R02", "T3-R03", "T3-R10", "T3-R15", "T3-R16", "T3-R17"]);
    for (let index = 1; index <= 17; index += 1) {
      const id = `T3-R${String(index).padStart(2, "0")}`;
      const row = evidence.split("\n").find((line) => line.includes(`**${id}**`));
      expect(row, `missing row for ${id}`).toBeDefined();
      const columns = (row ?? "").split("|").map((cell) => cell.trim());
      if (filled.has(id)) {
        expect(columns[3]).not.toBe("");
        expect(columns[5]).toBe("2026-11-26");
        expect(columns[6]).not.toBe("");
      } else {
        expect(columns[3]).toBe("");
        expect(columns[5]).toBe("");
        expect(columns[6]).toBe("");
      }
    }
    expect(evidence).toContain("`npm run explain`");
    expect(evidence).toContain("`npm run test:invalid`");
  });

  it("keeps tooling pointed at real evidence paths", () => {
    expect(read("scripts/run-explain.ts")).toContain("evidenceDir");
    expect(read("scripts/run-explain.ts")).toContain('"explain-plans.log"');
    expect(read("scripts/test-invalid-inserts.ts")).toContain("evidenceDir");
    expect(read("scripts/test-invalid-inserts.ts")).toContain('"invalid-inserts.log"');
  });
});
