import { eq } from "drizzle-orm"
import { config } from "@/config"
import { attempt } from "@/core/attempt"
import {
  ConflictError,
  InvalidCredentialsError,
  InvalidTokenError,
  NotFoundError,
  RateLimitError,
} from "@/core/errors"
import { redis } from "@/core/redis"
import { db } from "@/db/client"
import { users } from "@/db/schemas"
import { hitRateLimit } from "@/middlewares/rate-limit.middleware"
import { normalizePhone } from "./phone"
import { destroyAllSessions, hashToken, randomToken } from "./session.service"

// Long enough for a chat message to be read
const RESET_TTL_SECONDS = 86400

// Verified when the account doesn't exist, so timing doesn't reveal that
const dummyHash = Bun.password.hash(randomToken())

export const register = (input: {
  phone: string
  password: string
  name: string
}) =>
  attempt("register", async () => {
    const [user] = await db
      .insert(users)
      .values({
        phone: input.phone,
        name: input.name,
        passwordHash: await Bun.password.hash(input.password),
      })
      .onConflictDoNothing({ target: users.phone })
      .returning()
    if (!user) {
      throw new ConflictError("Sudah ada akun dengan nomor ini")
    }
    return user
  })

/** One spelling for every way to write the same number or email address */
const normalizeLogin = (login: string) =>
  login.includes("@") ? login.trim().toLowerCase() : normalizePhone(login)

export async function findUserByLogin(login: string) {
  const value = normalizeLogin(login)
  if (!value) return undefined
  return db.query.users.findFirst({
    where: eq(value.includes("@") ? users.email : users.phone, value),
  })
}

export const login = (name: string, password: string) =>
  attempt("login", async () => {
    // Per account, on top of the per-IP limit on the route
    const limit = `login-account:${normalizeLogin(name)}`
    const retryAfter = await hitRateLimit(limit, 10, 900)
    if (retryAfter !== null) throw new RateLimitError(retryAfter)

    const user = await findUserByLogin(name)
    const valid = await Bun.password.verify(
      password,
      user?.passwordHash ?? (await dummyHash),
    )
    if (!user || !valid) throw new InvalidCredentialsError()
    if (user.disabled) {
      throw new InvalidCredentialsError("Akun ini dinonaktifkan")
    }
    await redis.del(`ratelimit:${limit}`)
    return user
  })

/** A link that sets a new password once, for an admin to send to the user */
export const createPasswordLink = (userId: string) =>
  attempt("createPasswordLink", async () => {
    const user = await db.query.users.findFirst({ where: eq(users.id, userId) })
    if (!user) throw new NotFoundError("Pengguna tidak ditemukan")
    const token = randomToken()
    await redis.set(
      `password-reset:${hashToken(token)}`,
      user.id,
      "EX",
      RESET_TTL_SECONDS,
    )
    return { url: `${config.APP_URL}/reset-password?token=${token}` }
  })

export const resetPassword = (token: string, password: string) =>
  attempt("resetPassword", async () => {
    const userId = (await redis.send("GETDEL", [
      `password-reset:${hashToken(token)}`,
    ])) as string | null
    if (!userId) throw new InvalidTokenError()
    await db
      .update(users)
      .set({
        passwordHash: await Bun.password.hash(password),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
    await destroyAllSessions(userId)
  })

export const changePassword = (
  userId: string,
  currentPassword: string,
  newPassword: string,
) =>
  attempt("changePassword", async () => {
    const user = await db.query.users.findFirst({ where: eq(users.id, userId) })
    if (
      !user ||
      !(await Bun.password.verify(currentPassword, user.passwordHash))
    ) {
      throw new InvalidCredentialsError("Kata sandi Anda saat ini salah")
    }
    await db
      .update(users)
      .set({
        passwordHash: await Bun.password.hash(newPassword),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
    await destroyAllSessions(userId)
  })
