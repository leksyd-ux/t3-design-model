import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { config } from "../config/index.js";

const { Pool } = pg;

type DbError = { code?: string; constraint?: string; message?: string };

function splitStatements(sql: string): string[] {
  return sql
    .split(";")
    .map((chunk) =>
      chunk
        .split(/\r?\n/)
        .filter((line) => !line.trimStart().startsWith("--"))
        .join("\n")
        .trim()
    )
    .filter((chunk) => chunk.length > 0);
}

export async function testInvalidInserts(): Promise<void> {
  const sqlPath = path.resolve(process.cwd(), "scripts", "invalid-inserts.sql");
  const evidenceDir = path.resolve(process.cwd(), "evidence");
  const logFilePath = path.join(evidenceDir, "invalid-inserts.log");

  fs.mkdirSync(evidenceDir, { recursive: true });
  const statements = splitStatements(fs.readFileSync(sqlPath, "utf8"));

  const lines = [
    "Invalid insert rejection log — Task 3",
    `Generated: ${new Date().toISOString()}`,
    `Source: ${path.relative(process.cwd(), sqlPath)}`,
    "",
  ];

  if (statements.length !== 3) {
    lines.push(`STUDENT TODO: expected 3 executable statements, found ${statements.length}.`);
  }

  const pool = new Pool({ connectionString: config.DATABASE_URL });
  const client = await pool.connect();
  let rejected = 0;

  try {
    for (const [index, statement] of statements.entries()) {
      let outcome = "ACCEPTED — STUDENT TODO: check the constraint you meant to test";
      try {
        await client.query(statement);
      } catch (err) {
        const error = err as DbError;
        rejected += 1;
        outcome = `REJECTED code=${error.code ?? "unknown"} constraint=${error.constraint ?? "unknown"} message=${error.message ?? "no message"}`;
      }
      lines.push(`TEST ${index + 1}: ${outcome}`);
      lines.push(`SQL: ${statement.replace(/\s+/g, " ").trim()}`);
      lines.push("");
    }

    if (statements.length === 3 && rejected === 3) {
      lines.push("Result: 3/3 rejected.");
    } else {
      lines.push(`STUDENT TODO: ${rejected}/${statements.length} rejected. Fix the template before claiming evidence.`);
    }

    fs.writeFileSync(logFilePath, `${lines.join("\n")}\n`, "utf8");
    console.log(`Wrote ${path.relative(process.cwd(), logFilePath)}`);

    if (statements.length !== 3 || rejected !== 3) {
      process.exitCode = 1;
    }
  } finally {
    client.release();
    await pool.end();
  }
}

if (
  process.argv[1]?.endsWith("test-invalid-inserts.ts") ||
  process.argv[1]?.endsWith("test-invalid-inserts.js")
) {
  void testInvalidInserts().catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  });
}
