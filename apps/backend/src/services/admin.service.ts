import { asc, desc, eq, inArray, sql } from "drizzle-orm"
import { attempt } from "@/core/attempt"
import { NotFoundError } from "@/core/errors"
import { db } from "@/db/client"
import {
  customRequests,
  messages,
  orderItems,
  orders,
  products,
  productVariants,
  type ShippingMethod,
  shippingMethods,
  type Voucher,
  vouchers,
} from "@/db/schemas"
import { getStoreSettings } from "./content.service"
import { PAID_STATUSES } from "./order.service"

const DAYS = 30

export const getDashboard = () =>
  attempt("getDashboard", async () => {
    const { lowStockThreshold } = await getStoreSettings()
    // Days in the shop's timezone, including those without any sales
    const daily = db.execute<{ day: string; revenue: number; orders: number }>(
      sql`
        select to_char(d.day, 'YYYY-MM-DD') as day,
               coalesce(sum(o.total), 0)::float8 as revenue,
               count(o.id)::int as orders
        from generate_series(
          (now() at time zone 'Asia/Jakarta')::date - ${DAYS - 1}::int,
          (now() at time zone 'Asia/Jakarta')::date,
          interval '1 day'
        ) as d(day)
        left join orders o
          on (o.paid_at at time zone 'Asia/Jakarta')::date = d.day::date
         and o.status in ('processing', 'shipped', 'completed')
        group by d.day
        order by d.day
      `,
    )
    const [dailyRows, statusRows, [unread], [requests], lowStock, topProducts] =
      await Promise.all([
        daily,
        db
          .select({
            status: orders.status,
            count: sql<number>`count(*)::int`,
          })
          .from(orders)
          .groupBy(orders.status),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(messages)
          .where(eq(messages.read, false)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(customRequests)
          .where(eq(customRequests.status, "new")),
        db
          .select({
            productId: products.id,
            productName: products.name,
            variantName: productVariants.name,
            stock: productVariants.stock,
          })
          .from(productVariants)
          .innerJoin(products, eq(products.id, productVariants.productId))
          .where(
            sql`${products.status} = 'active' and not ${products.madeToOrder} and ${productVariants.stock} <= ${lowStockThreshold}`,
          )
          .orderBy(asc(productVariants.stock), asc(products.name))
          .limit(8),
        db
          .select({
            productName: orderItems.productName,
            quantity: sql<number>`sum(${orderItems.quantity})::int`,
            revenue: sql<number>`sum(${orderItems.quantity} * ${orderItems.price}::bigint)::float8`,
          })
          .from(orderItems)
          .innerJoin(orders, eq(orders.id, orderItems.orderId))
          .where(inArray(orders.status, PAID_STATUSES))
          .groupBy(orderItems.productName)
          .orderBy(desc(sql`sum(${orderItems.quantity})`))
          .limit(5),
      ])

    const counts = new Map(statusRows.map((row) => [row.status, row.count]))
    return {
      daily: dailyRows.map(({ day, revenue, orders: orderCount }) => ({
        day,
        revenue,
        orders: orderCount,
      })),
      toReview: counts.get("payment_review") ?? 0,
      toShip: counts.get("processing") ?? 0,
      awaitingPayment: counts.get("pending_payment") ?? 0,
      unreadMessages: unread?.count ?? 0,
      newRequests: requests?.count ?? 0,
      lowStock,
      topProducts,
    }
  })

type VoucherInput = Omit<
  Voucher,
  "id" | "usedCount" | "createdAt" | "updatedAt"
>

export const listVouchers = () =>
  attempt("listVouchers", async () =>
    db.select().from(vouchers).orderBy(desc(vouchers.createdAt)),
  )

export const saveVoucher = (id: string | null, input: VoucherInput) =>
  attempt("saveVoucher", async () => {
    const [row] = id
      ? await db
          .update(vouchers)
          .set({ ...input, updatedAt: new Date() })
          .where(eq(vouchers.id, id))
          .returning()
      : await db.insert(vouchers).values(input).returning()
    if (!row) throw new NotFoundError("Voucher tidak ditemukan")
    return { id: row.id }
  })

export const deleteVoucher = (id: string) =>
  attempt("deleteVoucher", async () => {
    await db.delete(vouchers).where(eq(vouchers.id, id))
  })

type ShippingMethodInput = Omit<
  ShippingMethod,
  "id" | "createdAt" | "updatedAt"
>

export const listShippingMethods = () =>
  attempt("listShippingMethods", async () =>
    db
      .select()
      .from(shippingMethods)
      .orderBy(asc(shippingMethods.position), asc(shippingMethods.basePrice)),
  )

export const saveShippingMethod = (
  id: string | null,
  input: ShippingMethodInput,
) =>
  attempt("saveShippingMethod", async () => {
    const [row] = id
      ? await db
          .update(shippingMethods)
          .set({ ...input, updatedAt: new Date() })
          .where(eq(shippingMethods.id, id))
          .returning()
      : await db.insert(shippingMethods).values(input).returning()
    if (!row) throw new NotFoundError("Metode pengiriman tidak ditemukan")
    return { id: row.id }
  })

export const deleteShippingMethod = (id: string) =>
  attempt("deleteShippingMethod", async () => {
    await db.delete(shippingMethods).where(eq(shippingMethods.id, id))
  })
