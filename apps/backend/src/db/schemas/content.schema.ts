import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"
import { foreignId, primaryId, timestamps } from "./_helpers"
import { media } from "./catalog.schema"

export const pages = pgTable("pages", {
  id: primaryId(),
  slug: text().notNull().unique(),
  title: text().notNull(),
  summary: text().notNull().default(""),
  /** Markdown */
  body: text().notNull().default(""),
  published: boolean().notNull().default(false),
  /** Position in the footer menu */
  position: integer().notNull().default(0),
  ...timestamps({ withTimezone: true }),
})

/** Photos rotating in the animated banner on the home page */
export const slides = pgTable("slides", {
  id: primaryId(),
  mediaId: foreignId("media_id", () => media.id, {
    onDelete: "cascade",
  }).notNull(),
  position: integer().notNull().default(0),
  ...timestamps({ withTimezone: true }),
})

export const galleryItems = pgTable("gallery_items", {
  id: primaryId(),
  mediaId: foreignId("media_id", () => media.id, {
    onDelete: "cascade",
  }).notNull(),
  caption: text().notNull().default(""),
  position: integer().notNull().default(0),
  ...timestamps({ withTimezone: true }),
})

/** Always exactly one row, with id 1 */
export const storeSettings = pgTable(
  "store_settings",
  {
    id: integer().primaryKey().default(1),
    storeName: text().notNull().default("Acung Rajut"),
    heroTitle: text().notNull().default(""),
    heroText: text().notNull().default(""),
    metaDescription: text().notNull().default(""),
    /** Digits with the country code, as used by wa.me links */
    whatsapp: text().notNull().default(""),
    instagram: text().notNull().default(""),
    address: text().notNull().default(""),
    openingHours: text().notNull().default(""),
    lowStockThreshold: integer().notNull().default(3),
    /** Set once the demo catalog was loaded, so it is never loaded twice */
    demoSeededAt: timestamp({ withTimezone: true }),
  },
  (t) => [check("single_row", sql`${t.id} = 1`)],
)

/** Where customers transfer their payment to */
export const bankAccounts = pgTable("bank_accounts", {
  id: primaryId(),
  bank: text().notNull(),
  number: text().notNull(),
  holder: text().notNull(),
  position: integer().notNull().default(0),
})

export type Page = typeof pages.$inferSelect
export type StoreSettings = typeof storeSettings.$inferSelect
export type BankAccount = typeof bankAccounts.$inferSelect
