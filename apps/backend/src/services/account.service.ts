import {
  and,
  count,
  desc,
  eq,
  ilike,
  isNotNull,
  ne,
  or,
  sql,
} from "drizzle-orm"
import { attempt } from "@/core/attempt"
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors"
import { likePattern, searchPhone } from "@/core/http"
import { db } from "@/db/client"
import {
  type Address,
  addresses,
  orders,
  type UserRole,
  users,
} from "@/db/schemas"
import { PAID_STATUSES } from "./order.service"
import { destroyAllSessions } from "./session.service"

export const updateProfile = (
  userId: string,
  input: { name: string; phone: string },
) =>
  attempt("updateProfile", async () => {
    const { name, phone } = input
    if (phone) {
      const other = await db.query.users.findFirst({
        where: and(eq(users.phone, phone), ne(users.id, userId)),
      })
      if (other) throw new ConflictError("Sudah ada akun dengan nomor ini")
    }
    const [user] = await db
      .update(users)
      .set({ name, phone: phone || null, updatedAt: new Date() })
      .where(
        and(
          eq(users.id, userId),
          // Whoever signs in with the number can't remove it
          phone ? undefined : isNotNull(users.email),
        ),
      )
      .returning()
    if (!user) throw new ValidationError("Nomor WhatsApp wajib diisi")
    return user
  })

export type AddressInput = Omit<
  Address,
  "id" | "userId" | "createdAt" | "updatedAt"
>

export const listAddresses = (userId: string) =>
  attempt("listAddresses", async () =>
    db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, userId))
      .orderBy(desc(addresses.isDefault), desc(addresses.createdAt)),
  )

export const saveAddress = (
  userId: string,
  id: string | null,
  input: AddressInput,
) =>
  attempt("saveAddress", async () => {
    return db.transaction(async (tx) => {
      const [row] = id
        ? await tx
            .update(addresses)
            .set({ ...input, updatedAt: new Date() })
            .where(and(eq(addresses.id, id), eq(addresses.userId, userId)))
            .returning()
        : await tx
            .insert(addresses)
            .values({ ...input, userId })
            .returning()
      if (!row) throw new NotFoundError("Alamat tidak ditemukan")
      if (row.isDefault) {
        await tx
          .update(addresses)
          .set({ isDefault: false })
          .where(and(eq(addresses.userId, userId), ne(addresses.id, row.id)))
      }
      return { id: row.id }
    })
  })

export const deleteAddress = (userId: string, id: string) =>
  attempt("deleteAddress", async () => {
    await db
      .delete(addresses)
      .where(and(eq(addresses.id, id), eq(addresses.userId, userId)))
  })

// --- Admin -----------------------------------------------------------------

export const listUsers = (query: {
  page: number
  pageSize: number
  search?: string
  role?: UserRole
}) =>
  attempt("listUsers", async () => {
    const where = and(
      query.role ? eq(users.role, query.role) : undefined,
      query.search
        ? or(
            ilike(users.name, likePattern(query.search)),
            ilike(users.email, likePattern(query.search)),
            searchPhone(users.phone, query.search),
          )
        : undefined,
    )
    const paid = sql.join(
      PAID_STATUSES.map((status) => sql`${status}`),
      sql`, `,
    )
    const [items, [totals]] = await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          phone: users.phone,
          role: users.role,
          disabled: users.disabled,
          createdAt: users.createdAt,
          orderCount: sql<number>`count(${orders.id})::int`,
          totalSpent: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.status} in (${paid})), 0)::float8`,
        })
        .from(users)
        .leftJoin(orders, eq(orders.userId, users.id))
        .where(where)
        .groupBy(users.id)
        .orderBy(desc(users.createdAt))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      db.select({ total: count() }).from(users).where(where),
    ])
    return {
      items,
      total: totals?.total ?? 0,
      page: query.page,
      pageSize: query.pageSize,
    }
  })

export const updateUserAccess = (
  actorId: string,
  id: string,
  input: { role: UserRole; disabled: boolean },
) =>
  attempt("updateUserAccess", async () => {
    // Also guarantees that at least one admin always remains
    if (actorId === id) {
      throw new ConflictError("Anda tidak bisa mengubah akses Anda sendiri")
    }
    const updated = await db
      .update(users)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning({ id: users.id })
    if (updated.length === 0)
      throw new NotFoundError("Pengguna tidak ditemukan")
    if (input.disabled) await destroyAllSessions(id)
  })
