import path from "node:path"
import { migrate } from "drizzle-orm/bun-sql/migrator"
import { logger } from "@/core/logger"
import { closeDatabase, db } from "@/db/client"

await migrate(db, {
  migrationsFolder: path.join(import.meta.dir, "../drizzle"),
})
logger.info("✅ Migrations applied")
await closeDatabase()
