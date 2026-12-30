import type { CookieOptions } from "@bunkit/server"
import { eq } from "drizzle-orm"
import { config, secureCookies } from "@/config"
import { SESSION_COOKIE } from "@/config/constants"
import { redis } from "@/core/redis"
import { db } from "@/db/client"
import { type User, users } from "@/db/schemas"

const TTL_SECONDS = config.SESSION_TTL_DAYS * 86400

export function randomToken(bytes = 32): string {
  return crypto
    .getRandomValues(new Uint8Array(bytes))
    .toBase64({ alphabet: "base64url", omitPadding: true })
}

/** Tokens are stored hashed: reading Redis does not give usable sessions */
export function hashToken(token: string): string {
  return new Bun.CryptoHasher("sha256").update(token).digest("hex")
}

export function readCookie(req: Request, name: string): string | null {
  return new Bun.CookieMap(req.headers.get("cookie") ?? "").get(name)
}

export function cookieOptions(maxAge: number): CookieOptions {
  return {
    httpOnly: true,
    secure: secureCookies,
    sameSite: "Lax",
    path: "/",
    maxAge,
  }
}

export const sessionCookieOptions = cookieOptions(TTL_SECONDS)

export async function createSession(userId: string): Promise<string> {
  const token = randomToken()
  const hash = hashToken(token)
  await redis.set(`session:${hash}`, userId, "EX", TTL_SECONDS)
  await redis.sadd(`user-sessions:${userId}`, hash)
  await redis.expire(`user-sessions:${userId}`, TTL_SECONDS)
  return token
}

export async function getUserBySessionToken(
  token: string,
): Promise<User | null> {
  const userId = await redis.get(`session:${hashToken(token)}`)
  if (!userId) return null
  // Read on every request, so role changes and disabling apply at once
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) })
  return user && !user.disabled ? user : null
}

export async function getSessionUser(req: Request): Promise<User | null> {
  const token = readCookie(req, SESSION_COOKIE)
  return token ? getUserBySessionToken(token) : null
}

export async function destroySession(req: Request): Promise<void> {
  const token = readCookie(req, SESSION_COOKIE)
  if (token) await redis.del(`session:${hashToken(token)}`)
}

/** Sign the user out everywhere, e.g. after a password change */
export async function destroyAllSessions(userId: string): Promise<void> {
  const hashes = await redis.smembers(`user-sessions:${userId}`)
  for (const hash of hashes) await redis.del(`session:${hash}`)
  await redis.del(`user-sessions:${userId}`)
}
