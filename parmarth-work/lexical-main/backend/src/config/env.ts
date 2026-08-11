import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  FRONTEND_ORIGIN: z.string().default("http://localhost:3000"),

  PREFLIGHT_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  SCAN_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  MAX_SCAN_DURATION_MS: z.coerce.number().int().positive().default(180000),
  MAX_RESPONSE_BYTES: z.coerce.number().int().positive().default(10485760),
  MAX_HTML_LENGTH: z.coerce.number().int().positive().default(5000000),
  MAX_DOM_SNAPSHOT_BYTES: z.coerce.number().int().positive().default(5000000),
  MAX_URL_LENGTH: z.coerce.number().int().positive().default(2048),
  MAX_REDIRECTS: z.coerce.number().int().nonnegative().default(5),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(60),
  MAX_CONCURRENT_PREFLIGHTS: z.coerce.number().int().positive().default(3),
  MAX_CONCURRENT_SCANS: z.coerce.number().int().positive().default(2),

  STORE_RAW_ANALYZER_OUTPUT: z.coerce.boolean().default(true),

  MAX_FIXES_PER_SCAN: z.coerce.number().int().positive().default(5),
  MAX_FIXES_PER_IP_PER_HOUR: z.coerce.number().int().positive().default(20),
  FIX_CACHE_TTL_MS: z.coerce.number().int().positive().default(1800000),

  MAX_REPO_ZIP_BYTES: z.coerce.number().int().positive().default(52428800),
  MAX_REPO_FILE_COUNT: z.coerce.number().int().positive().default(3000),
  MAX_REPO_SOURCE_FILE_BYTES: z.coerce.number().int().positive().default(500000),
  MAX_REPO_TOTAL_SOURCE_BYTES: z.coerce.number().int().positive().default(50000000),
  MAX_REPO_DOWNLOAD_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
  SOURCE_WORKSPACE_TTL_MS: z.coerce.number().int().positive().default(1800000),
  MAX_CONCURRENT_SOURCE_JOBS: z.coerce.number().int().positive().default(1),

  AI_PROVIDER: z.enum(["gemini", "openai", "fallback"]).default("fallback"),
  AI_MODEL: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),

  USER_AGENT: z.string().default("AccessiFixScanner/0.1"),
  VERSION: z.string().default("0.1.0"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info")
});

export const env = envSchema.parse(process.env);
