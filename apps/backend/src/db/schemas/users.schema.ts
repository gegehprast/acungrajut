import { boolean, pgEnum, pgTable, text } from "drizzle-orm/pg-core"
import { foreignId, primaryId, timestamps } from "./_helpers"

export const userRole = pgEnum("user_role", ["customer", "staff", "admin"])

export const users = pgTable("users", {
  id: primaryId(),
  /** Always stored in lowercase */
  email: text().notNull().unique(),
  passwordHash: text().notNull(),
  name: text().notNull(),
  phone: text().notNull().default(""),
  role: userRole().notNull().default("customer"),
  disabled: boolean().notNull().default(false),
  ...timestamps({ withTimezone: true }),
})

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
