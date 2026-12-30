import { logger } from "@/core/logger"
import { sendEmail } from "@/core/mailer"
import {
  processNextEmail,
  promoteDelayedEmails,
  recoverEmailJobs,
} from "@/core/queue"
import { createBlockingRedis, redis } from "@/core/redis"
import { shutdownManager } from "@/core/shutdown-manager"
import { closeDatabase, pingDatabase } from "@/db/client"
import { cancelExpiredOrders } from "@/services/order.service"

/**
 * Background work: sends queued emails and cancels unpaid orders.
 * Run exactly one worker, since startup re-queues all unfinished emails.
 */
const EXPIRY_INTERVAL_MS = 60_000

shutdownManager.setupSignalHandlers()
shutdownManager.setupErrorHandlers()

await Promise.all([pingDatabase(), redis.connect()])
const blocking = await createBlockingRedis()
await recoverEmailJobs()

async function runForever(name: string, step: () => Promise<void>) {
  while (!shutdownManager.isShuttingDownNow()) {
    try {
      await step()
    } catch (error) {
      if (shutdownManager.isShuttingDownNow()) return
      logger.error(`Worker task failed: ${name}`, { error })
      await Bun.sleep(5000)
    }
  }
}

const emails = runForever("emails", async () => {
  await promoteDelayedEmails()
  await processNextEmail(blocking, sendEmail)
})

runForever("expired orders", async () => {
  const cancelled = await cancelExpiredOrders()
  if (cancelled > 0) logger.info("Cancelled unpaid orders", { cancelled })
  await Bun.sleep(EXPIRY_INTERVAL_MS)
})

shutdownManager.onShutdown("connections", async () => {
  // Let an email that is being sent finish. An idle wait takes at most 5s.
  await emails
  blocking.close()
  redis.close()
  await closeDatabase()
})

logger.info("✅ Worker ready")
