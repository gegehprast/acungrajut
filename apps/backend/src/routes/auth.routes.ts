import { createRoute } from "@bunkit/server"
import { z } from "zod"
import { CART_COOKIE, SESSION_COOKIE } from "@/config/constants"
import {
  errorResponse,
  OkSchema,
  SESSION_AUTH,
  send,
  sendOk,
  validId,
} from "@/core/http"
import type { User } from "@/db/schemas"
import { currentUser, requireUser } from "@/middlewares/auth.middleware"
import { rateLimit } from "@/middlewares/rate-limit.middleware"
import {
  deleteAddress,
  listAddresses,
  saveAddress,
  updateProfile,
} from "@/services/account.service"
import {
  changePassword,
  login,
  register,
  requestPasswordReset,
  resetPassword,
} from "@/services/auth.service"
import { mergeGuestCart } from "@/services/cart.service"
import {
  cookieOptions,
  createSession,
  destroySession,
  getSessionUser,
  sessionCookieOptions,
} from "@/services/session.service"
import { Email, Phone, RequiredText } from "./schemas"

const Password = z
  .string()
  .min(8, "Gunakan minimal 8 karakter")
  .max(128, "Gunakan maksimal 128 karakter")

const MeSchema = z
  .object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
    phone: z.string(),
    role: z.enum(["customer", "staff", "admin"]),
  })
  .meta({ id: "Me" })

const SessionSchema = z.object({ user: MeSchema.nullable() })

function toMe({ id, email, name, phone, role }: User) {
  return { id, email, name, phone, role }
}

createRoute("POST", "/api/auth/register")
  .openapi({ operationId: "register", tags: ["Auth"] })
  .middlewares(rateLimit("register", 10, 3600))
  .body(z.object({ name: RequiredText(100), email: Email, password: Password }))
  .response(SessionSchema)
  .errors([409, 429])
  .handler(async ({ req, body, res }) => {
    const result = await register(body)
    if (result.isErr()) return errorResponse(result.error)
    const token = await createSession(result.value.id)
    await mergeGuestCart(req, result.value.id)
    return res
      .cookie(SESSION_COOKIE, token, sessionCookieOptions)
      .cookie(CART_COOKIE, "", cookieOptions(0))
      .ok({ user: toMe(result.value) })
  })

createRoute("POST", "/api/auth/login")
  .openapi({ operationId: "login", tags: ["Auth"] })
  .middlewares(rateLimit("login", 30, 900))
  .body(z.object({ email: Email, password: z.string().max(128) }))
  .response(SessionSchema)
  .errors([401, 429])
  .handler(async ({ req, body, res }) => {
    const result = await login(body.email, body.password)
    if (result.isErr()) return errorResponse(result.error)
    const token = await createSession(result.value.id)
    await mergeGuestCart(req, result.value.id)
    return res
      .cookie(SESSION_COOKIE, token, sessionCookieOptions)
      .cookie(CART_COOKIE, "", cookieOptions(0))
      .ok({ user: toMe(result.value) })
  })

createRoute("POST", "/api/auth/logout")
  .openapi({ operationId: "logout", tags: ["Auth"] })
  .response(SessionSchema)
  .handler(async ({ req, res }) => {
    await destroySession(req)
    return res.cookie(SESSION_COOKIE, "", cookieOptions(0)).ok({ user: null })
  })

createRoute("GET", "/api/auth/session")
  .openapi({
    operationId: "getSession",
    summary: "Current user, or null when signed out",
    tags: ["Auth"],
  })
  .response(SessionSchema)
  .handler(async ({ req, res }) => {
    const user = await getSessionUser(req)
    return res.ok({ user: user && toMe(user) })
  })

createRoute("POST", "/api/auth/forgot-password")
  .openapi({ operationId: "forgotPassword", tags: ["Auth"] })
  .middlewares(rateLimit("forgot-password", 5, 3600))
  .body(z.object({ email: Email }))
  .response(OkSchema)
  .errors([429])
  .handler(async ({ body, res }) => {
    const result = await requestPasswordReset(body.email)
    return sendOk(res, result)
  })

createRoute("POST", "/api/auth/reset-password")
  .openapi({ operationId: "resetPassword", tags: ["Auth"] })
  .middlewares(rateLimit("reset-password", 10, 3600))
  .body(z.object({ token: z.string().min(1).max(200), password: Password }))
  .response(OkSchema)
  .errors([429])
  .handler(async ({ body, res }) => {
    const result = await resetPassword(body.token, body.password)
    return sendOk(res, result)
  })

// --- Account ---------------------------------------------------------------

createRoute("PUT", "/api/account/profile")
  .openapi({ operationId: "updateProfile", tags: ["Account"] })
  .security(SESSION_AUTH)
  .middlewares(requireUser())
  .body(z.object({ name: RequiredText(100), phone: Phone.or(z.literal("")) }))
  .response(MeSchema)
  .handler(async ({ ctx, body, res }) => {
    const result = await updateProfile(currentUser(ctx).id, body)
    return send(res, result.map(toMe))
  })

createRoute("POST", "/api/account/password")
  .openapi({
    operationId: "changePassword",
    summary: "Change password and sign out other devices",
    tags: ["Account"],
  })
  .security(SESSION_AUTH)
  .middlewares(requireUser(), rateLimit("change-password", 10, 900))
  .body(
    z.object({ currentPassword: z.string().max(128), newPassword: Password }),
  )
  .response(OkSchema)
  .handler(async ({ ctx, body, res }) => {
    const { id } = currentUser(ctx)
    const result = await changePassword(
      id,
      body.currentPassword,
      body.newPassword,
    )
    if (result.isErr()) return errorResponse(result.error)
    return res
      .cookie(SESSION_COOKIE, await createSession(id), sessionCookieOptions)
      .ok({ ok: true })
  })

const AddressFields = z.object({
  label: RequiredText(50),
  recipient: RequiredText(100),
  phone: Phone,
  line: RequiredText(300),
  city: RequiredText(100),
  province: RequiredText(100),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "Kode pos terdiri dari 5 angka"),
  isDefault: z.boolean(),
})

createRoute("GET", "/api/account/addresses")
  .openapi({ operationId: "listAddresses", tags: ["Account"] })
  .security(SESSION_AUTH)
  .middlewares(requireUser())
  .response(z.array(AddressFields.extend({ id: z.string() })))
  .handler(async ({ ctx, res }) =>
    send(res, await listAddresses(currentUser(ctx).id)),
  )

createRoute("POST", "/api/account/addresses")
  .openapi({ operationId: "createAddress", tags: ["Account"] })
  .security(SESSION_AUTH)
  .middlewares(requireUser())
  .body(AddressFields)
  .response(z.object({ id: z.string() }))
  .handler(async ({ ctx, body, res }) =>
    send(res, await saveAddress(currentUser(ctx).id, null, body)),
  )

createRoute("PUT", "/api/account/addresses/:id")
  .openapi({ operationId: "updateAddress", tags: ["Account"] })
  .security(SESSION_AUTH)
  .middlewares(requireUser(), validId())
  .body(AddressFields)
  .response(z.object({ id: z.string() }))
  .errors([404])
  .handler(async ({ ctx, params, body, res }) => {
    return send(res, await saveAddress(currentUser(ctx).id, params.id, body))
  })

createRoute("DELETE", "/api/account/addresses/:id")
  .openapi({ operationId: "deleteAddress", tags: ["Account"] })
  .security(SESSION_AUTH)
  .middlewares(requireUser(), validId())
  .response(OkSchema)
  .handler(async ({ ctx, params, res }) => {
    const result = await deleteAddress(currentUser(ctx).id, params.id)
    return sendOk(res, result)
  })
