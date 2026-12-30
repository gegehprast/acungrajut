import { createServer, SecuritySchemes } from "@bunkit/server"
import { z } from "zod"
import { config, isDevelopment } from "@/config"
import { SESSION_COOKIE } from "@/config/constants"
import { logger } from "@/core/logger"
import { loggingMiddleware } from "@/middlewares/logging.middleware"

// Default validation messages in Indonesian
z.config(z.locales.id())

const allowedOrigins = new Set(
  [config.APP_URL, ...config.CORS_ORIGIN.split(",")]
    .map((origin) => origin.trim())
    .filter(Boolean),
)

export const server = createServer({
  port: config.PORT,
  host: config.HOST,
  development: isDevelopment,
  maxRequestBodySize: config.HTTP_MAX_REQUEST_BODY_SIZE,
  globalMiddlewares: [loggingMiddleware()],
  onError: (error, request) =>
    logger.error("Unhandled error", { error, url: request?.url }),
  openapi: {
    title: `${config.APP_NAME} API`,
    version: "1.0.0",
    description: "Storefront and admin API",
    securitySchemes: {
      session: SecuritySchemes.apiKeyCookie(
        SESSION_COOKIE,
        "HTTP-only session cookie set by /api/auth/login",
      ),
    },
    servers: [{ url: config.APP_URL }],
  },
  // Requests from any other origin get a 403. Together with SameSite=Lax
  // cookies this is what protects the cookie session against CSRF.
  cors: {
    origin: (origin) => allowedOrigins.has(origin),
    credentials: true,
  },
})
