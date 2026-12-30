import type { MiddlewareFn } from "@bunkit/server"
import { RateLimitError } from "@/core/errors"
import { clientIp, errorResponse } from "@/core/http"
import { logger } from "@/core/logger"
import { redis } from "@/core/redis"

/**
 * Count one attempt in a fixed window. Returns the seconds to wait when the
 * limit is exceeded, or null when the attempt is allowed.
 */
export async function hitRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<number | null> {
  const redisKey = `ratelimit:${key}`
  try {
    const count = await redis.incr(redisKey)
    if (count === 1) await redis.expire(redisKey, windowSeconds)
    if (count <= limit) return null
    const ttl = await redis.ttl(redisKey)
    // A crash between INCR and EXPIRE would otherwise block the key forever
    if (ttl < 0) await redis.expire(redisKey, windowSeconds)
    return ttl > 0 ? ttl : windowSeconds
  } catch (error) {
    logger.warn("Rate limiter unavailable, allowing request", { error })
    return null
  }
}

/** Limit requests per IP address */
export function rateLimit(
  name: string,
  limit: number,
  windowSeconds: number,
): MiddlewareFn {
  return async ({ req, bunServer, next }) => {
    const key = `${name}:${clientIp(req, bunServer)}`
    const retryAfter = await hitRateLimit(key, limit, windowSeconds)
    if (retryAfter !== null) {
      return errorResponse(new RateLimitError(retryAfter))
    }
    return next()
  }
}
