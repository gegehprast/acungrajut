import { createTokenAuth, createWebSocketRoute } from "@bunkit/server"
import { z } from "zod"
import { SESSION_COOKIE } from "@/config/constants"
import { AdminEventSchema } from "@/core/events"
import { getUserBySessionToken } from "@/services/session.service"

export const ADMIN_TOPIC = "admin"

/** Tells open admin panels about new orders, payments and messages */
createWebSocketRoute("/ws/admin")
  .serverMessages(
    z.union([
      ...AdminEventSchema.options,
      z.object({ type: z.literal("pong") }),
    ]),
  )
  .authenticate(
    createTokenAuth(
      async (token) => {
        const user = await getUserBySessionToken(token)
        return user && user.role !== "customer" ? { id: user.id } : null
      },
      { cookieName: SESSION_COOKIE, checkHeader: false, checkQuery: false },
    ),
  )
  .onConnect((ws) => ws.subscribe(ADMIN_TOPIC))
  // Keeps the connection from being closed as idle
  .on("ping", z.object({}), (ws) => ws.send({ type: "pong" }))
  .build()
