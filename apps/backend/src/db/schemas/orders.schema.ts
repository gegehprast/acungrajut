import { sql } from "drizzle-orm"
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { foreignId, primaryId, timestamps } from "./_helpers"
import { products, productVariants } from "./catalog.schema"
import { users } from "./users.schema"

const instant = () => timestamp({ withTimezone: true })
const rupiah = () => bigint({ mode: "number" })

/** The id is the visitor's cart cookie, or found through the user */
export const carts = pgTable("carts", {
  id: primaryId(),
  userId: foreignId("user_id", () => users.id, {
    onDelete: "cascade",
  }).unique(),
  ...timestamps({ withTimezone: true }),
})

export const cartItems = pgTable(
  "cart_items",
  {
    cartId: foreignId("cart_id", () => carts.id, {
      onDelete: "cascade",
    }).notNull(),
    variantId: foreignId("variant_id", () => productVariants.id, {
      onDelete: "cascade",
    }).notNull(),
    quantity: integer().notNull(),
    createdAt: instant().notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.cartId, t.variantId] }),
    check("quantity_positive", sql`${t.quantity} > 0`),
  ],
)

export const voucherType = pgEnum("voucher_type", [
  "percent",
  "fixed",
  "free_shipping",
])

export const vouchers = pgTable("vouchers", {
  id: primaryId(),
  /** Always stored in uppercase */
  code: text().notNull().unique(),
  type: voucherType().notNull(),
  /** Percentage, or rupiah for `fixed`. Unused for `free_shipping`. */
  value: integer().notNull().default(0),
  minSubtotal: integer().notNull().default(0),
  /** Cap for `percent` vouchers */
  maxDiscount: integer(),
  usageLimit: integer(),
  usedCount: integer().notNull().default(0),
  startsAt: instant(),
  endsAt: instant(),
  active: boolean().notNull().default(true),
  ...timestamps({ withTimezone: true }),
})

export const shippingMethods = pgTable("shipping_methods", {
  id: primaryId(),
  name: text().notNull(),
  description: text().notNull().default(""),
  /** Covers the first kilogram */
  basePrice: integer().notNull(),
  /** Added for every further started kilogram */
  pricePerKg: integer().notNull().default(0),
  active: boolean().notNull().default(true),
  position: integer().notNull().default(0),
  ...timestamps({ withTimezone: true }),
})

export const orderStatus = pgEnum("order_status", [
  "pending_payment",
  "payment_review",
  "processing",
  "shipped",
  "completed",
  "cancelled",
])

/** Names, prices and addresses are copied, so later edits don't alter orders */
export const orders = pgTable(
  "orders",
  {
    id: primaryId(),
    number: text().notNull().unique(),
    /** Lets a guest open the order from the emailed link */
    accessKey: text().notNull(),
    userId: foreignId("user_id", () => users.id, { onDelete: "set null" }),
    status: orderStatus().notNull().default("pending_payment"),
    email: text().notNull(),
    recipient: text().notNull(),
    phone: text().notNull(),
    addressLine: text().notNull(),
    city: text().notNull(),
    province: text().notNull(),
    postalCode: text().notNull(),
    note: text().notNull().default(""),
    shippingMethod: text().notNull(),
    trackingNumber: text().notNull().default(""),
    voucherId: foreignId("voucher_id", () => vouchers.id, {
      onDelete: "set null",
    }),
    voucherCode: text(),
    subtotal: rupiah().notNull(),
    discount: rupiah().notNull(),
    shippingCost: rupiah().notNull(),
    total: rupiah().notNull(),
    /** File name in the private storage directory */
    paymentProof: text(),
    /** While payment is pending: when the order is cancelled automatically */
    expiresAt: instant(),
    paidAt: instant(),
    ...timestamps({ withTimezone: true }),
  },
  (t) => [
    index().on(t.userId),
    index().on(t.status, t.expiresAt),
    index().on(t.createdAt),
  ],
)

export const orderItems = pgTable(
  "order_items",
  {
    id: primaryId(),
    orderId: foreignId("order_id", () => orders.id, {
      onDelete: "cascade",
    }).notNull(),
    productId: foreignId("product_id", () => products.id, {
      onDelete: "set null",
    }),
    variantId: foreignId("variant_id", () => productVariants.id, {
      onDelete: "set null",
    }),
    productName: text().notNull(),
    productSlug: text().notNull(),
    variantName: text().notNull(),
    sku: text().notNull(),
    imageId: uuid(),
    price: integer().notNull(),
    quantity: integer().notNull(),
    /** How many of these came out of stock; the rest is made to order */
    fromStock: integer().notNull().default(0),
  },
  (t) => [index().on(t.orderId)],
)

/** History shown to staff, and to the customer without the note's author */
export const orderEvents = pgTable(
  "order_events",
  {
    id: primaryId(),
    orderId: foreignId("order_id", () => orders.id, {
      onDelete: "cascade",
    }).notNull(),
    status: orderStatus().notNull(),
    note: text().notNull().default(""),
    actor: text().notNull(),
    createdAt: instant().notNull().defaultNow(),
  },
  (t) => [index().on(t.orderId)],
)

export type Voucher = typeof vouchers.$inferSelect
export type ShippingMethod = typeof shippingMethods.$inferSelect
export type Order = typeof orders.$inferSelect
export type OrderStatus = Order["status"]
export type OrderItem = typeof orderItems.$inferSelect
