import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { config } from "../config/index.js";

const { Pool } = pg;

type Row = Record<string, unknown>;
type QueryResultLike = { rows?: Row[] };

function resultRows(result: QueryResultLike | QueryResultLike[] | undefined): Row[] {
  if (!result) {
    return [];
  }
  const results = Array.isArray(result) ? result : [result];
  return results.flatMap((item) => item.rows ?? []);
}

function formatRows(rows: Row[]): string {
  if (rows.length === 0) {
    return "STUDENT TODO: no result rows were produced. Fill scripts/explain.sql with real queries.";
  }
  return rows.map((row) => Object.values(row).map((value) => String(value)).join("\t")).join("\n");
}

export async function runExplainPlans(): Promise<void> {
  const sqlPath = path.resolve(process.cwd(), "scripts", "explain.sql");
  const evidenceDir = path.resolve(process.cwd(), "evidence");
  const logFilePath = path.join(evidenceDir, "explain-plans.log");

  fs.mkdirSync(evidenceDir, { recursive: true });
  const sql = fs.readFileSync(sqlPath, "utf8");

  const pool = new Pool({ connectionString: config.DATABASE_URL });
  const client = await pool.connect();

  try {
    const result = (await client.query(sql)) as QueryResultLike | QueryResultLike[] | undefined;
    const output = [
      "EXPLAIN ANALYZE output — Task 3",
      `Generated: ${new Date().toISOString()}`,
      `Source: ${path.relative(process.cwd(), sqlPath)}`,
      "",
      formatRows(resultRows(result)),
      "",
    ].join("\n");

    fs.writeFileSync(logFilePath, output, "utf8");
    console.log(`Wrote ${path.relative(process.cwd(), logFilePath)}`);
  } finally {
    client.release();
    await pool.end();
  }
}

if (process.argv[1]?.endsWith("run-explain.ts") || process.argv[1]?.endsWith("run-explain.js")) {
  void runExplainPlans().catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  });
}
