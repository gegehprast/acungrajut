import { eq } from "drizzle-orm"
import { config } from "@/config"
import { attempt } from "@/core/attempt"
import {
  ConflictError,
  InvalidCredentialsError,
  InvalidTokenError,
  RateLimitError,
} from "@/core/errors"
import { enqueueEmail } from "@/core/queue"
import { redis } from "@/core/redis"
import { db } from "@/db/client"
import { users } from "@/db/schemas"
import { hitRateLimit } from "@/middlewares/rate-limit.middleware"
import { destroyAllSessions, hashToken, randomToken } from "./session.service"

const RESET_TTL_SECONDS = 3600

// Verified when the account doesn't exist, so timing doesn't reveal that
const dummyHash = Bun.password.hash(randomToken())

export const register = (input: {
  email: string
  password: string
  name: string
}) =>
  attempt("register", async () => {
    const [user] = await db
      .insert(users)
      .values({
        email: input.email,
        name: input.name,
        passwordHash: await Bun.password.hash(input.password),
      })
      .onConflictDoNothing({ target: users.email })
      .returning()
    if (!user) {
      throw new ConflictError("Sudah ada akun dengan email ini")
    }
    return user
  })

export const login = (email: string, password: string) =>
  attempt("login", async () => {
    // Per account, on top of the per-IP limit on the route
    const retryAfter = await hitRateLimit(`login-account:${email}`, 10, 900)
    if (retryAfter !== null) throw new RateLimitError(retryAfter)

    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    })
    const valid = await Bun.password.verify(
      password,
      user?.passwordHash ?? (await dummyHash),
    )
    if (!user || !valid) throw new InvalidCredentialsError()
    if (user.disabled) {
      throw new InvalidCredentialsError("Akun ini dinonaktifkan")
    }
    await redis.del(`ratelimit:login-account:${email}`)
    return user
  })

/** Succeeds even for unknown addresses, to not reveal who has an account */
export const requestPasswordReset = (email: string) =>
  attempt("requestPasswordReset", async () => {
    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    })
    if (!user || user.disabled) return
    const token = randomToken()
    await redis.set(
      `password-reset:${hashToken(token)}`,
      user.id,
      "EX",
      RESET_TTL_SECONDS,
    )
    await enqueueEmail({
      to: user.email,
      subject: "Atur ulang kata sandi Acung Rajut",
      text: `Halo ${user.name},

Buka tautan ini untuk membuat kata sandi baru. Tautan hanya bisa dipakai sekali dan berlaku selama satu jam.

${config.APP_URL}/reset-password?token=${token}

If you did not ask for this, you can ignore this email.`,
    })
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
