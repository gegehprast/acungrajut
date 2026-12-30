import { timingSafeEqual } from "node:crypto"
import path from "node:path"
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  lt,
  or,
  type SQL,
  sql,
} from "drizzle-orm"
import { config } from "@/config"
import { attempt } from "@/core/attempt"
import { invalidateCache } from "@/core/cache"
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors"
import { publishAdminEvent } from "@/core/events"
import { likePattern } from "@/core/http"
import { db, type Transaction } from "@/db/client"
import {
  bankAccounts,
  cartItems,
  carts,
  customRequests,
  media,
  type Order,
  type OrderStatus,
  orderEvents,
  orderItems,
  orders,
  productVariants,
  shippingMethods,
  type User,
  type Voucher,
  vouchers,
} from "@/db/schemas"
import { getCartView, loadCartLines } from "./cart.service"
import { PRIVATE_DIR, storePrivateImage, toImage } from "./media.service"
import { sendOrderEmail } from "./order-emails"
import {
  formatRupiah,
  shippingCost,
  voucherDiscount,
  voucherProblem,
} from "./pricing"
import { randomToken } from "./session.service"

export const PAID_STATUSES: OrderStatus[] = [
  "processing",
  "shipped",
  "completed",
]

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["payment_review", "processing", "cancelled"],
  payment_review: ["processing", "pending_payment", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["completed"],
  completed: [],
  cancelled: [],
}

// Without 0/O and 1/I, since numbers are read out loud and retyped
const NUMBER_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"

export function generateNumber(prefix: string): string {
  const date = new Date().toISOString().slice(2, 10).replaceAll("-", "")
  const random = [...crypto.getRandomValues(new Uint8Array(5))]
    .map((byte) => NUMBER_ALPHABET[byte % 32])
    .join("")
  return `${prefix}-${date}-${random}`
}

function expiryDate(): Date {
  return new Date(Date.now() + config.ORDER_EXPIRY_HOURS * 3600_000)
}

// --- Checkout --------------------------------------------------------------

export async function listActiveShippingMethods() {
  return db
    .select()
    .from(shippingMethods)
    .where(eq(shippingMethods.active, true))
    .orderBy(asc(shippingMethods.position), asc(shippingMethods.basePrice))
}

function findVoucher(code: string, tx: Transaction | typeof db = db) {
  return tx.select().from(vouchers).where(eq(vouchers.code, code))
}

/** Prices for the checkout page. A bad voucher is reported, not an error. */
export const quoteCheckout = (
  cartId: string | null,
  input: { shippingMethodId?: string; voucherCode?: string },
) =>
  attempt("quoteCheckout", async () => {
    const cart = await getCartView(cartId)
    const methods = await listActiveShippingMethods()
    const shippingOptions = methods.map((method) => ({
      id: method.id,
      name: method.name,
      description: method.description,
      cost: shippingCost(method, cart.weightGrams),
    }))
    const selected =
      shippingOptions.find(({ id }) => id === input.shippingMethodId) ??
      shippingOptions[0]
    const shipping = selected?.cost ?? 0

    let discount = 0
    let voucherError: string | null = null
    if (input.voucherCode) {
      const [voucher] = await findVoucher(input.voucherCode)
      voucherError = voucherProblem(voucher, cart.subtotal)
      if (voucher && !voucherError) {
        discount = voucherDiscount(voucher, cart.subtotal, shipping)
      }
    }

    return {
      cart,
      shippingOptions,
      shippingMethodId: selected?.id ?? null,
      voucherError,
      subtotal: cart.subtotal,
      shippingCost: shipping,
      discount,
      total: cart.subtotal + shipping - discount,
    }
  })

export interface CheckoutInput {
  email: string
  recipient: string
  phone: string
  addressLine: string
  city: string
  province: string
  postalCode: string
  note: string
  shippingMethodId: string
  voucherCode?: string
  /** The total the customer saw and agreed to */
  expectedTotal: number
}

export const placeOrder = (
  cartId: string | null,
  user: User | null,
  input: CheckoutInput,
) =>
  attempt("placeOrder", async () => {
    if (!cartId) throw new ValidationError("Keranjang Anda kosong")
    const { shippingMethodId, voucherCode, expectedTotal, ...contact } = input

    const order = await db.transaction(async (tx) => {
      // A double click waits here and then finds the cart already empty
      await tx.select().from(carts).where(eq(carts.id, cartId)).for("update")
      const lines = await loadCartLines(cartId, tx)
      if (lines.length === 0) throw new ValidationError("Keranjang Anda kosong")

      // Always in the same order, so parallel checkouts can't deadlock
      const byVariant = lines.toSorted((a, b) =>
        a.variant.id.localeCompare(b.variant.id),
      )
      const fromStock = new Map<string, number>()
      for (const { variant, product, quantity } of byVariant) {
        const [current] = await tx
          .select({ stock: productVariants.stock })
          .from(productVariants)
          .where(eq(productVariants.id, variant.id))
          .for("update")
        const taken = Math.min(current?.stock ?? 0, quantity)
        if (
          !current ||
          product.status !== "active" ||
          (taken < quantity && !product.madeToOrder)
        ) {
          throw new ConflictError(
            `"${product.name}" tidak lagi tersedia sebanyak ini. Silakan perbarui keranjang Anda.`,
          )
        }
        fromStock.set(variant.id, taken)
        await tx
          .update(productVariants)
          .set({ stock: current.stock - taken })
          .where(eq(productVariants.id, variant.id))
      }

      const method = await findShippingMethod(tx, shippingMethodId)
      const subtotal = lines.reduce(
        (sum, line) => sum + line.variant.price * line.quantity,
        0,
      )
      const weight = lines.reduce(
        (sum, line) => sum + line.product.weightGrams * line.quantity,
        0,
      )
      const shipping = shippingCost(method, weight)

      let voucher: Voucher | undefined
      let discount = 0
      if (voucherCode) {
        ;[voucher] = await findVoucher(voucherCode, tx).for("update")
        const problem = voucherProblem(voucher, subtotal)
        if (problem || !voucher) {
          throw new ConflictError(problem ?? "Voucher ini tidak bisa dipakai")
        }
        discount = voucherDiscount(voucher, subtotal, shipping)
        await tx
          .update(vouchers)
          .set({ usedCount: sql`${vouchers.usedCount} + 1` })
          .where(eq(vouchers.id, voucher.id))
      }

      const created = await insertOrder(tx, {
        contact,
        user,
        shippingMethod: method.name,
        shippingCost: shipping,
        subtotal,
        discount,
        voucher,
        expectedTotal,
        items: lines.map(({ variant, product, quantity, image }) => ({
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          productSlug: product.slug,
          variantName: variant.name,
          sku: variant.sku,
          imageId: image?.id,
          price: variant.price,
          quantity,
          fromStock: fromStock.get(variant.id) ?? 0,
        })),
      })
      await tx.delete(cartItems).where(eq(cartItems.cartId, cartId))
      return created
    })

    await Promise.all([announceOrder(order), invalidateCache()])
    return { number: order.number, accessKey: order.accessKey }
  })

export async function findShippingMethod(tx: Transaction, id: string) {
  const [method] = await tx
    .select()
    .from(shippingMethods)
    .where(and(eq(shippingMethods.id, id), eq(shippingMethods.active, true)))
  if (!method) {
    throw new ConflictError("Silakan pilih metode pengiriman lain")
  }
  return method
}

/** Save an order whose prices were worked out by the caller */
export async function insertOrder(
  tx: Transaction,
  input: {
    contact: Omit<
      CheckoutInput,
      "shippingMethodId" | "voucherCode" | "expectedTotal"
    >
    user: User | null
    shippingMethod: string
    shippingCost: number
    subtotal: number
    discount: number
    voucher?: Voucher
    expectedTotal: number
    items: Array<Omit<typeof orderItems.$inferInsert, "orderId">>
  },
): Promise<Order> {
  const { contact, user, voucher, expectedTotal, items, ...amounts } = input
  const total = amounts.subtotal + amounts.shippingCost - amounts.discount
  if (total !== expectedTotal) {
    throw new ConflictError(
      `Harga telah berubah: totalnya sekarang ${formatRupiah(total)}. Silakan periksa kembali pesanan Anda.`,
    )
  }

  const isFree = total === 0
  const [order] = await tx
    .insert(orders)
    .values({
      ...contact,
      ...amounts,
      number: generateNumber("AR"),
      accessKey: randomToken(24),
      userId: user?.id,
      status: isFree ? "processing" : "pending_payment",
      voucherId: voucher?.id,
      voucherCode: voucher?.code,
      total,
      expiresAt: isFree ? null : expiryDate(),
      paidAt: isFree ? new Date() : null,
    })
    .returning()
  if (!order) throw new Error("Insert returned no row")

  await tx
    .insert(orderItems)
    .values(items.map((item) => ({ ...item, orderId: order.id })))
  await tx.insert(orderEvents).values({
    orderId: order.id,
    status: order.status,
    note: "Pesanan dibuat",
    actor: user?.name ?? "Tamu",
  })
  return order
}

export async function announceOrder(order: Order): Promise<void> {
  await Promise.all([
    sendOrderEmail(order, "placed"),
    publishAdminEvent({
      type: "order_created",
      orderNumber: order.number,
      total: order.total,
    }),
  ])
}

// --- Reading ---------------------------------------------------------------

async function describeOrder(order: Order) {
  const [items, events] = await Promise.all([
    db
      .select({ item: orderItems, image: media })
      .from(orderItems)
      .leftJoin(media, eq(media.id, orderItems.imageId))
      .where(eq(orderItems.orderId, order.id))
      .orderBy(asc(orderItems.productName), asc(orderItems.id)),
    db
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.orderId, order.id))
      .orderBy(asc(orderEvents.createdAt)),
  ])
  const { accessKey: _, paymentProof, ...visible } = order
  return {
    ...visible,
    hasPaymentProof: paymentProof !== null,
    items: items.map(({ item, image }) => ({
      id: item.id,
      productSlug: item.productSlug,
      productName: item.productName,
      variantName: item.variantName,
      sku: item.sku,
      price: item.price,
      quantity: item.quantity,
      image: image && toImage(image),
    })),
    events: events.map(({ id, status, note, actor, createdAt }) => ({
      id,
      status,
      note,
      actor,
      createdAt,
    })),
  }
}

export function keysMatch(a: string, b: string): boolean {
  const [left, right] = [Buffer.from(a), Buffer.from(b)]
  return left.length === right.length && timingSafeEqual(left, right)
}

/** Allowed for the owner, for staff, and with the key from the email link */
async function findAccessibleOrder(
  number: string,
  user: User | null,
  key?: string,
): Promise<Order> {
  const order = await db.query.orders.findFirst({
    where: eq(orders.number, number),
  })
  const allowed =
    order &&
    ((user && (order.userId === user.id || user.role !== "customer")) ||
      (key && keysMatch(key, order.accessKey)))
  // The same answer in both cases, to not reveal which numbers exist
  if (!allowed) throw new NotFoundError("Pesanan tidak ditemukan")
  return order
}

export const getOrder = (number: string, user: User | null, key?: string) =>
  attempt("getOrder", async () => {
    const order = await findAccessibleOrder(number, user, key)
    const [detail, accounts] = await Promise.all([
      describeOrder(order),
      order.status === "pending_payment"
        ? db.select().from(bankAccounts).orderBy(asc(bankAccounts.position))
        : [],
    ])
    return {
      ...detail,
      // Staff names are internal
      events: detail.events.map(({ actor: _, ...event }) => event),
      bankAccounts: accounts,
    }
  })

export const getPaymentProofPath = (
  number: string,
  user: User | null,
  key?: string,
) =>
  attempt("getPaymentProofPath", async () => {
    const order = await findAccessibleOrder(number, user, key)
    if (!order.paymentProof)
      throw new NotFoundError("Belum ada bukti pembayaran")
    return path.join(PRIVATE_DIR, order.paymentProof)
  })

export const listUserOrders = (userId: string) =>
  attempt("listUserOrders", async () => {
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt))
      .limit(200)
    return summarize(rows)
  })

async function summarize(rows: Order[]) {
  const counts = rows.length
    ? await db
        .select({
          orderId: orderItems.orderId,
          quantity: sql<number>`sum(${orderItems.quantity})::int`,
        })
        .from(orderItems)
        .where(
          inArray(
            orderItems.orderId,
            rows.map((order) => order.id),
          ),
        )
        .groupBy(orderItems.orderId)
    : []
  const quantities = new Map(counts.map((row) => [row.orderId, row.quantity]))
  return rows.map((order) => ({
    id: order.id,
    number: order.number,
    status: order.status,
    recipient: order.recipient,
    email: order.email,
    total: order.total,
    itemCount: quantities.get(order.id) ?? 0,
    createdAt: order.createdAt,
  }))
}

export const listAdminOrders = (query: {
  page: number
  pageSize: number
  search?: string
  status?: OrderStatus
}) =>
  attempt("listAdminOrders", async () => {
    const conditions: Array<SQL | undefined> = []
    if (query.status) conditions.push(eq(orders.status, query.status))
    if (query.search) {
      const pattern = likePattern(query.search)
      conditions.push(
        or(
          ilike(orders.number, pattern),
          ilike(orders.recipient, pattern),
          ilike(orders.email, pattern),
          ilike(orders.phone, pattern),
        ),
      )
    }
    const where = and(...conditions)
    const [rows, [totals]] = await Promise.all([
      db
        .select()
        .from(orders)
        .where(where)
        .orderBy(desc(orders.createdAt))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      db.select({ total: count() }).from(orders).where(where),
    ])
    return {
      items: await summarize(rows),
      total: totals?.total ?? 0,
      page: query.page,
      pageSize: query.pageSize,
    }
  })

export const getAdminOrder = (number: string) =>
  attempt("getAdminOrder", async () => {
    const order = await db.query.orders.findFirst({
      where: eq(orders.number, number),
    })
    if (!order) throw new NotFoundError("Pesanan tidak ditemukan")
    return {
      ...(await describeOrder(order)),
      nextStatuses: TRANSITIONS[order.status],
    }
  })

// --- Status changes --------------------------------------------------------

interface Transition {
  to: OrderStatus
  actor: string
  note?: string
  trackingNumber?: string
  paymentProof?: string
  /** Refuse unless the order is currently in one of these */
  from?: OrderStatus[]
  /** Refuse unless the order is past its payment deadline */
  onlyIfExpired?: boolean
}

async function transitionOrder(
  orderId: string,
  change: Transition,
): Promise<{ order: Order; from: OrderStatus }> {
  const result = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .for("update")
    if (!order) throw new NotFoundError("Pesanan tidak ditemukan")
    if (
      !TRANSITIONS[order.status].includes(change.to) ||
      (change.from && !change.from.includes(order.status)) ||
      (change.onlyIfExpired &&
        !(order.expiresAt && order.expiresAt <= new Date()))
    ) {
      throw new ConflictError(
        "Pesanan ini baru saja berubah. Silakan muat ulang halaman.",
      )
    }

    if (change.to === "cancelled") await releaseOrder(tx, order)

    const [updated] = await tx
      .update(orders)
      .set({
        status: change.to,
        trackingNumber: change.trackingNumber,
        paymentProof: change.paymentProof,
        paidAt: change.to === "processing" ? new Date() : undefined,
        // After a rejected proof the customer gets the full time again
        expiresAt: change.to === "pending_payment" ? expiryDate() : null,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId))
      .returning()
    if (!updated) throw new Error("Update returned no row")
    await tx.insert(orderEvents).values({
      orderId,
      status: change.to,
      note: change.note ?? "",
      actor: change.actor,
    })
    return { order: updated, from: order.status }
  })

  await publishAdminEvent({
    type:
      change.to === "payment_review" ? "payment_submitted" : "order_updated",
    orderNumber: result.order.number,
  })
  return result
}

/** Undo what the order took: stock, the voucher use and the custom quote */
async function releaseOrder(tx: Transaction, order: Order): Promise<void> {
  const items = await tx
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id))
    .orderBy(asc(orderItems.variantId))
  for (const { variantId, fromStock } of items) {
    if (!variantId || fromStock === 0) continue
    await tx
      .update(productVariants)
      .set({ stock: sql`${productVariants.stock} + ${fromStock}::int` })
      .where(eq(productVariants.id, variantId))
  }
  // The customer can accept the same quote again
  await tx
    .update(customRequests)
    .set({ status: "quoted", orderId: null, updatedAt: new Date() })
    .where(eq(customRequests.orderId, order.id))
  if (order.voucherId) {
    await tx
      .update(vouchers)
      .set({ usedCount: sql`greatest(0, ${vouchers.usedCount} - 1)` })
      .where(eq(vouchers.id, order.voucherId))
  }
}

export const submitPaymentProof = (
  number: string,
  user: User | null,
  key: string | undefined,
  file: File,
) =>
  attempt("submitPaymentProof", async () => {
    const order = await findAccessibleOrder(number, user, key)
    if (order.status !== "pending_payment") {
      throw new ConflictError("Pesanan ini tidak sedang menunggu pembayaran")
    }
    const paymentProof = await storePrivateImage(file)
    await transitionOrder(order.id, {
      to: "payment_review",
      from: ["pending_payment"],
      actor: "Pelanggan",
      note: "Bukti pembayaran diunggah",
      paymentProof,
    })
  })

export const cancelOwnOrder = (
  number: string,
  user: User | null,
  key?: string,
) =>
  attempt("cancelOwnOrder", async () => {
    const order = await findAccessibleOrder(number, user, key)
    const { order: cancelled } = await transitionOrder(order.id, {
      to: "cancelled",
      from: ["pending_payment"],
      actor: "Pelanggan",
      note: "Dibatalkan oleh pelanggan",
    })
    await Promise.all([
      sendOrderEmail(cancelled, "cancelled"),
      invalidateCache(),
    ])
  })

export const confirmReceived = (
  number: string,
  user: User | null,
  key?: string,
) =>
  attempt("confirmReceived", async () => {
    const order = await findAccessibleOrder(number, user, key)
    await transitionOrder(order.id, {
      to: "completed",
      actor: "Pelanggan",
      note: "Pesanan diterima",
    })
  })

export const updateOrderStatus = (
  number: string,
  staff: User,
  input: { status: OrderStatus; note: string; trackingNumber?: string },
) =>
  attempt("updateOrderStatus", async () => {
    const existing = await db.query.orders.findFirst({
      where: eq(orders.number, number),
    })
    if (!existing) throw new NotFoundError("Pesanan tidak ditemukan")

    const { order, from } = await transitionOrder(existing.id, {
      to: input.status,
      actor: staff.name,
      note: input.note,
      trackingNumber:
        input.status === "shipped" ? input.trackingNumber : undefined,
    })

    if (order.status === "processing") await sendOrderEmail(order, "paid")
    if (order.status === "shipped") await sendOrderEmail(order, "shipped")
    if (order.status === "pending_payment" && from === "payment_review") {
      await sendOrderEmail(order, "payment_rejected", input.note)
    }
    if (order.status === "cancelled") {
      await Promise.all([
        sendOrderEmail(order, "cancelled", input.note),
        invalidateCache(),
      ])
    }
  })

/** Run regularly by the worker. Returns how many orders were cancelled. */
export async function cancelExpiredOrders(): Promise<number> {
  const expired = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.status, "pending_payment"),
        lt(orders.expiresAt, new Date()),
      ),
    )
    .limit(100)

  let cancelled = 0
  for (const { id } of expired) {
    const result = await attempt("cancelExpiredOrder", () =>
      transitionOrder(id, {
        to: "cancelled",
        from: ["pending_payment"],
        onlyIfExpired: true,
        actor: "Sistem",
        note: "Pembayaran tidak diterima tepat waktu",
      }),
    )
    if (result.isOk()) {
      cancelled++
      await sendOrderEmail(
        result.value.order,
        "cancelled",
        "Kami tidak menerima pembayaran Anda tepat waktu.",
      )
    }
  }
  if (cancelled > 0) await invalidateCache()
  return cancelled
}
