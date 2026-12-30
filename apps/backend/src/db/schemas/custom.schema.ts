import { sql } from "drizzle-orm"
import {
  customType,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
} from "drizzle-orm/pg-core"
import { foreignId, primaryId, timestamps } from "./_helpers"
import { products } from "./catalog.schema"
import { orders } from "./orders.schema"
import { users } from "./users.schema"

export const customRequestStatus = pgEnum("custom_request_status", [
  "new",
  "quoted",
  "ordered",
  "declined",
  "cancelled",
])

/** One line of an offer. Prices and weights are per piece. */
export interface QuoteItem {
  title: string
  quantity: number
  price: number
  weightGrams: number
}

/** Drizzle's own jsonb() stores a JSON string inside the JSON with Bun's SQL */
const quoteItems = customType<{ data: QuoteItem[] }>({
  dataType: () => "jsonb",
  toDriver: (items) => sql`${JSON.stringify(items)}::text::jsonb`,
})

/**
 * A wish for something that isn't in the shop, or for a change to something
 * that is. The shop answers with a price, and accepting it makes an order.
 */
export const customRequests = pgTable(
  "custom_requests",
  {
    id: primaryId(),
    number: text().notNull().unique(),
    /** Lets a guest open the request from the link in the chat */
    accessKey: text().notNull(),
    userId: foreignId("user_id", () => users.id, { onDelete: "set null" }),
    status: customRequestStatus().notNull().default("new"),
    name: text().notNull(),
    phone: text().notNull(),
    description: text().notNull(),
    /** How many pieces were asked for, all variations together */
    quantity: integer().notNull().default(1),
    /** The existing product to adjust, if any */
    productId: foreignId("product_id", () => products.id, {
      onDelete: "set null",
    }),
    /** The offer, empty until the shop has answered with a price */
    quote: quoteItems().notNull().default(sql`'[]'::jsonb`),
    /** From the shop: an explanation of the quote, or why it was declined */
    shopNote: text().notNull().default(""),
    orderId: foreignId("order_id", () => orders.id, { onDelete: "set null" }),
    ...timestamps({ withTimezone: true }),
  },
  (t) => [
    index().on(t.userId),
    index().on(t.orderId),
    index().on(t.status, t.createdAt),
  ],
)

/** Example photos from the customer, kept in the private storage directory */
export const customRequestPhotos = pgTable(
  "custom_request_photos",
  {
    id: primaryId(),
    requestId: foreignId("request_id", () => customRequests.id, {
      onDelete: "cascade",
    }).notNull(),
    file: text().notNull(),
    ...timestamps({ withTimezone: true }),
  },
  (t) => [index().on(t.requestId)],
)

export type CustomRequest = typeof customRequests.$inferSelect
export type CustomRequestStatus = CustomRequest["status"]
