/**
 * Prints a link to choose a new password, for when no admin can sign in:
 *
 *   docker compose exec api bun scripts/password-link.ts <number or email>
 */
import { redis } from "@/core/redis"
import { closeDatabase } from "@/db/client"
import { createPasswordLink, findUserByLogin } from "@/services/auth.service"

const user = await findUserByLogin(process.argv[2] ?? "")
if (user) {
  await redis.connect()
  const result = await createPasswordLink(user.id)
  console.log(result.isOk() ? result.value.url : result.error.message)
  redis.close()
} else {
  console.error("No account with this WhatsApp number or email")
  process.exitCode = 1
}
await closeDatabase()
