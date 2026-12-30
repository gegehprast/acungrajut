import { RedisClient } from "bun"
import { config } from "@/config"
import { logger } from "@/core/logger"

/**
 * By default the client gives up for good after a few failed reconnects, and
 * lets commands wait while Redis is down. Keep trying, and fail right away.
 */
const options = { maxRetries: 1_000_000, enableOfflineQueue: false }

const RESUBSCRIBE_DELAY_MS = 1000

/** Shared client for ordinary commands. Entry points must connect() it first. */
export const redis = new RedisClient(config.REDIS_URL, options)

/** Dedicated connection for blocking commands */
export async function createBlockingRedis(): Promise<RedisClient> {
  const client = new RedisClient(config.REDIS_URL, options)
  await client.connect()
  return client
}

/**
 * Subscribe to a channel, and again whenever the connection was lost: Bun's
 * own reconnect does not restore subscriptions.
 */
export async function subscribeRedis(
  channel: string,
  onMessage: (message: string) => void,
): Promise<() => void> {
  let stopped = false
  let current: RedisClient | undefined

  async function open(): Promise<void> {
    const client = new RedisClient(config.REDIS_URL, { autoReconnect: false })
    current = client
    let lost = false
    const reopen = () => {
      if (lost || stopped) return
      lost = true
      client.close()
      setTimeout(() => {
        if (!stopped) open()
      }, RESUBSCRIBE_DELAY_MS)
    }
    client.onclose = reopen
    try {
      await client.connect()
      await client.subscribe(channel, onMessage)
    } catch (error) {
      logger.warn("Could not subscribe to Redis, trying again", {
        channel,
        error,
      })
      reopen()
    }
  }

  await open()
  return () => {
    stopped = true
    current?.close()
  }
}
