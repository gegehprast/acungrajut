import type { Result } from "@bunkit/result"
import type { MiddlewareFn, ResponseBuilder } from "@bunkit/server"
import type { Server as BunServer } from "bun"
import { type AnyColumn, ilike } from "drizzle-orm"
import { z } from "zod"
import { type AppError, NotFoundError, RateLimitError } from "@/core/errors"
import { normalizePhone } from "@/services/phone"

/** Turn an AppError into the API's standard error response */
export function errorResponse(error: AppError): Response {
  const headers =
    error instanceof RateLimitError
      ? { "Retry-After": String(error.retryAfter) }
      : undefined
  return Response.json(
    { message: error.message, code: error.code, details: error.details },
    { status: error.statusCode, headers },
  )
}

/** Respond with a service Result: 200 with the value, or the error */
export function send<T>(
  res: ResponseBuilder<T>,
  result: Result<T, AppError>,
): Response {
  return result.isOk() ? res.ok(result.value) : errorResponse(result.error)
}

/** Like send(), for operations that have nothing to return */
export function sendOk(
  res: ResponseBuilder<{ ok: true }>,
  result: Result<void, AppError>,
): Response {
  return result.isOk() ? res.ok({ ok: true }) : errorResponse(result.error)
}

/** 404 when the :id in the path is not a UUID, which Postgres would reject */
export function validId(): MiddlewareFn {
  return ({ params, next }) =>
    z.uuid().safeParse(params.id).success
      ? next()
      : errorResponse(new NotFoundError())
}

/** Marks a route in the OpenAPI spec as requiring the session cookie */
export const SESSION_AUTH = [{ session: [] }]

/**
 * The visitor's IP. nginx sets X-Real-IP and is the only way in: the API port
 * is not published by docker-compose.
 */
export function clientIp(req: Request, bunServer: BunServer<unknown>): string {
  return (
    req.headers.get("x-real-ip") ??
    bunServer.requestIP(req)?.address ??
    "unknown"
  )
}

/** A Date in handlers, an ISO string on the wire */
export const DateTime = z
  .date()
  .meta({ override: { type: "string", format: "date-time" } })

export const OkSchema = z.object({ ok: z.literal(true) }).meta({ id: "Ok" })

export const PageQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
})

export function paginated<T extends z.ZodType>(item: T) {
  return z.object({
    items: z.array(item),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
  })
}

export const Slug = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    "Hanya huruf kecil, angka, dan tanda hubung",
  )

/** Escape %, _ and \ so user input is matched literally by LIKE */
export function likePattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, "\\$&")}%`
}

/** Finds 62812... when searching for 0812 or +62 812. Ignores other text. */
export function searchPhone(column: AnyColumn, search: string) {
  if (!/^\+?[\d\s-]+$/.test(search)) return undefined
  return ilike(column, `%${normalizePhone(search)}%`)
}
