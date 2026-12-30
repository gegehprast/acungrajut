import { sql } from "drizzle-orm"
import { boolean, check, pgEnum, pgTable, text } from "drizzle-orm/pg-core"
import { foreignId, primaryId, timestamps } from "./_helpers"

export const userRole = pgEnum("user_role", ["customer", "staff", "admin"])

export const users = pgTable(
  "users",
  {
    id: primaryId(),
    /** WhatsApp number to sign in with: digits with the country code */
    phone: text().unique(),
    /** Only a login name, for the first admin. Always in lowercase. */
    email: text().unique(),
    passwordHash: text().notNull(),
    name: text().notNull(),
    role: userRole().notNull().default("customer"),
    disabled: boolean().notNull().default(false),
    ...timestamps({ withTimezone: true }),
  },
  (t) => [
    check("can_sign_in", sql`${t.phone} is not null or ${t.email} is not null`),
  ],
)

export const addresses = pgTable("addresses", {
  id: primaryId(),
  userId: foreignId("user_id", () => users.id, {
    onDelete: "cascade",
  }).notNull(),
  label: text().notNull(),
  recipient: text().notNull(),
  phone: text().notNull(),
  line: text().notNull(),
  city: text().notNull(),
  province: text().notNull(),
  postalCode: text().notNull(),
  isDefault: boolean().notNull().default(false),
  ...timestamps({ withTimezone: true }),
})

export type User = typeof users.$inferSelect
export type UserRole = User["role"]
export type Address = typeof addresses.$inferSelect
