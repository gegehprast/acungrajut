import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
} from "drizzle-orm/pg-core"
import { foreignId, primaryId, timestamps } from "./_helpers"

/**
 * An uploaded image. Only one original is ever uploaded; the sizes that the
 * storefront needs are generated, see media.service.ts.
 */
export const media = pgTable("media", {
  id: primaryId(),
  filename: text().notNull(),
  alt: text().notNull().default(""),
  width: integer().notNull(),
  height: integer().notNull(),
  /** What must stay visible when the image is cropped, in percent */
  focusX: integer().notNull().default(50),
  focusY: integer().notNull().default(50),
  /** Tiny blurred preview as a data URI, shown while the image loads */
  placeholder: text().notNull(),
  ...timestamps({ withTimezone: true }),
})

export const categories = pgTable("categories", {
  id: primaryId(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  description: text().notNull().default(""),
  position: integer().notNull().default(0),
  ...timestamps({ withTimezone: true }),
})

export const productStatus = pgEnum("product_status", [
  "draft",
  "active",
  "archived",
])

export const products = pgTable(
  "products",
  {
    id: primaryId(),
    name: text().notNull(),
    slug: text().notNull().unique(),
    /** Markdown */
    description: text().notNull().default(""),
    categoryId: foreignId("category_id", () => categories.id, {
      onDelete: "set null",
    }),
    status: productStatus().notNull().default("draft"),
    featured: boolean().notNull().default(false),
    material: text().notNull().default(""),
    dimensions: text().notNull().default(""),
    weightGrams: integer().notNull().default(0),
    /** Can be ordered without stock: then it is made for the customer */
    madeToOrder: boolean().notNull().default(true),
    ...timestamps({ withTimezone: true }),
  },
  (t) => [
    index().on(t.categoryId),
    index().on(t.status, t.createdAt),
    check("weight_not_negative", sql`${t.weightGrams} >= 0`),
  ],
)

export const productImages = pgTable(
  "product_images",
  {
    productId: foreignId("product_id", () => products.id, {
      onDelete: "cascade",
    }).notNull(),
    mediaId: foreignId("media_id", () => media.id, {
      onDelete: "cascade",
    }).notNull(),
    position: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.mediaId] })],
)

/**
 * What is actually bought. Every product has at least one variant; a product
 * without options has a single one with an empty name.
 */
export const productVariants = pgTable(
  "product_variants",
  {
    id: primaryId(),
    productId: foreignId("product_id", () => products.id, {
      onDelete: "cascade",
    }).notNull(),
    name: text().notNull().default(""),
    sku: text().notNull().unique(),
    /** Whole rupiah */
    price: integer().notNull(),
    /** Former price, shown struck through */
    compareAtPrice: integer(),
    /** Photo to show when this variant is selected */
    mediaId: foreignId("media_id", () => media.id, { onDelete: "set null" }),
    stock: integer().notNull().default(0),
    position: integer().notNull().default(0),
    ...timestamps({ withTimezone: true }),
  },
  (t) => [
    index().on(t.productId),
    check("price_not_negative", sql`${t.price} >= 0`),
    check("stock_not_negative", sql`${t.stock} >= 0`),
  ],
)

export type Media = typeof media.$inferSelect
export type Category = typeof categories.$inferSelect
export type Product = typeof products.$inferSelect
export type ProductVariant = typeof productVariants.$inferSelect
