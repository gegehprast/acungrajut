import path from "node:path"
import { z } from "zod"

const configSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  APP_NAME: z.string().default("Acung Rajut"),
  /** Public URL of the shop. Used in emails and to decide on secure cookies. */
  APP_URL: z
    .url()
    .default("http://localhost:5173")
    .transform((url) => url.replace(/\/+$/, "")),
  /** Where the API can fetch the built index.html, to inject SEO tags */
  FRONTEND_INTERNAL_URL: z.string().default("http://localhost:5173"),

  PORT: z.coerce.number().default(3001),
  HOST: z.string().default("0.0.0.0"),
  HTTP_MAX_REQUEST_BODY_SIZE: z.coerce.number().default(12 * 1024 * 1024),
  /** Extra allowed origins, comma separated. APP_URL is always allowed. */
  CORS_ORIGIN: z.string().default(""),

  DATABASE_URL: z.string(),
  REDIS_URL: z.string(),
  STORAGE_DIR: z
    .string()
    .default("./storage")
    .transform((dir) => path.resolve(dir)),

  SESSION_TTL_DAYS: z.coerce.number().default(30),
  /** Unpaid orders are cancelled and restocked after this many hours */
  ORDER_EXPIRY_HOURS: z.coerce.number().default(24),

  SMTP_HOST: z.string().default(""),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().default(""),
  SMTP_PASSWORD: z.string().default(""),
  MAIL_FROM: z.string().default("Acung Rajut <no-reply@localhost>"),

  ADMIN_EMAIL: z.string().default(""),
  ADMIN_PASSWORD: z.string().default(""),
  SEED_DEMO: z.stringbool().default(false),

  LOG_LEVEL: z
    .enum(["none", "error", "warn", "info", "debug", "trace"])
    .default("info"),
  LOG_DISABLED_COMPONENTS: z.string().default(""),
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().default(10000),
})

function parseConfig(): z.infer<typeof configSchema> {
  const parsed = configSchema.safeParse(process.env)
  if (!parsed.success) {
    console.error("❌ Invalid environment configuration:")
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join(".")}: ${issue.message}`)
    }
    process.exit(1)
  }
  return parsed.data
}

export const config = parseConfig()
export const isDevelopment = config.NODE_ENV === "development"
export const isProduction = config.NODE_ENV === "production"
export const secureCookies = config.APP_URL.startsWith("https://")
