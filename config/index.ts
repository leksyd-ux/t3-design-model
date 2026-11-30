import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const configSchema = z.object({
  DATABASE_URL: z.string().url().default("postgresql://user:password@localhost:5432/app_db"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

const parsed = configSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Configuration validation error:", parsed.error.format());
  process.exit(1);
}

export const config = parsed.data;
