import "@/types"
import { config } from "@/config"
import { subscribeAdminEvents } from "@/core/events"
import { logger } from "@/core/logger"
import { redis } from "@/core/redis"
import { server } from "@/core/server"
import { shutdownManager } from "@/core/shutdown-manager"
import { closeDatabase, pingDatabase } from "@/db/client"
import "@/routes"
import { ADMIN_TOPIC } from "@/routes/admin.websocket"

shutdownManager.setupSignalHandlers()
shutdownManager.setupErrorHandlers()

// Fail at startup, not on the first visitor
await Promise.all([pingDatabase(), redis.connect()])

const unsubscribe = await subscribeAdminEvents((event) =>
  server.ws.publish(ADMIN_TOPIC, event),
)

const started = await server.start()
if (started.isErr()) {
  logger.error("Could not start the server", { error: started.error })
  process.exit(1)
}

shutdownManager.onShutdown("connections", async () => {
  await server.stop()
  unsubscribe()
  redis.close()
  await closeDatabase()
})

logger.info(`✅ API ready at http://${config.HOST}:${config.PORT}`)
