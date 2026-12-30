import type { User } from "@/db/schemas"

declare module "@bunkit/server" {
  interface Context {
    /** Set by requireUser() / requireStaff() / requireAdmin() */
    user?: User
  }
}
