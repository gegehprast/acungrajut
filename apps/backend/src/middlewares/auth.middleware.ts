import type { Context, MiddlewareFn } from "@bunkit/server"
import { AuthRequiredError, ForbiddenError } from "@/core/errors"
import { errorResponse } from "@/core/http"
import type { User, UserRole } from "@/db/schemas"
import { getSessionUser } from "@/services/session.service"

function requireRole(...roles: UserRole[]): MiddlewareFn {
  return async ({ req, ctx, next }) => {
    const user = await getSessionUser(req)
    if (!user) return errorResponse(new AuthRequiredError())
    if (!roles.includes(user.role)) return errorResponse(new ForbiddenError())
    ctx.user = user
    return next()
  }
}

/** Any signed-in user */
export const requireUser = () => requireRole("customer", "staff", "admin")
/** Everyone who works in the shop */
export const requireStaff = () => requireRole("staff", "admin")
/** Shop owners: settings, staff accounts */
export const requireAdmin = () => requireRole("admin")

/** The user, in handlers behind one of the middlewares above */
export function currentUser(ctx: Context): User {
  if (!ctx.user) throw new Error("Route is missing an auth middleware")
  return ctx.user
}
