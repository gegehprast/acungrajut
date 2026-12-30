import { z } from "zod"
import { logger } from "@/core/logger"
import { redis, subscribeRedis } from "@/core/redis"

const CHANNEL = "admin-events"

/** Things the admin panel is told about as they happen */
export const AdminEventSchema = z.union([
  z.object({
    type: z.literal("order_created"),
    orderNumber: z.string(),
    total: z.number(),
  }),
  z.object({ type: z.literal("payment_submitted"), orderNumber: z.string() }),
  z.object({ type: z.literal("order_updated"), orderNumber: z.string() }),
  z.object({ type: z.literal("message_received"), name: z.string() }),
  z.object({
    type: z.literal("custom_request"),
    number: z.string(),
    name: z.string(),
  }),
])

export type AdminEvent = z.infer<typeof AdminEventSchema>

/**
 * Published through Redis rather than straight to the WebSocket server, so
 * events from the worker or from another API instance also arrive.
 */
export async function publishAdminEvent(event: AdminEvent): Promise<void> {
  try {
    await redis.publish(CHANNEL, JSON.stringify(event))
  } catch (error) {
    logger.warn("Could not publish admin event", { error })
  }
}

export function subscribeAdminEvents(
  onEvent: (event: AdminEvent) => void,
): Promise<() => void> {
  return subscribeRedis(CHANNEL, (message) =>
    onEvent(JSON.parse(message) as AdminEvent),
  )
}
