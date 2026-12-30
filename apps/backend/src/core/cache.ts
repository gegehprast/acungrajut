import { logger } from "@/core/logger"
import { redis } from "@/core/redis"

const VERSION_KEY = "cache:version"
const TTL_SECONDS = 300

/**
 * Cache public storefront reads. Every key includes a version, so one INCR
 * invalidates the lot. A Redis outage only costs speed, never correctness.
 */
export async function cached<T>(
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  let cacheKey: string | null = null
  try {
    cacheKey = `cache:${(await redis.get(VERSION_KEY)) ?? 0}:${key}`
    const hit = await redis.get(cacheKey)
    if (hit) return JSON.parse(hit) as T
  } catch (error) {
    logger.warn("Cache read failed", { key, error })
  }

  const value = await load()

  if (cacheKey) {
    redis
      .set(cacheKey, JSON.stringify(value), "EX", TTL_SECONDS)
      .catch((error) => logger.warn("Cache write failed", { key, error }))
  }
  return value
}

/** Call after any change that is visible in the storefront */
export async function invalidateCache(): Promise<void> {
  try {
    await redis.incr(VERSION_KEY)
  } catch (error) {
    logger.warn("Cache invalidation failed", { error })
  }
}
