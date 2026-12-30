import { logger } from "@/core/logger"
import { redis } from "@/core/redis"
import { shutdownManager } from "@/core/shutdown-manager"
import { closeDatabase, pingDatabase } from "@/db/client"
import { cancelExpiredOrders } from "@/services/order.service"

/** Background work: cancels unpaid orders once their time is up */
const EXPIRY_INTERVAL_MS = 60_000

shutdownManager.setupSignalHandlers()
shutdownManager.setupErrorHandlers()

await Promise.all([pingDatabase(), redis.connect()])

shutdownManager.onShutdown("connections", async () => {
  redis.close()
  await closeDatabase()
})

logger.info("✅ Worker ready")

while (!shutdownManager.isShuttingDownNow()) {
  try {
    const cancelled = await cancelExpiredOrders()
    if (cancelled > 0) logger.info("Cancelled unpaid orders", { cancelled })
  } catch (error) {
    logger.error("Could not cancel unpaid orders", { error })
  }
  await Bun.sleep(EXPIRY_INTERVAL_MS)
}
