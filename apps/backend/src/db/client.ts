import { SQL } from "bun"
import { drizzle } from "drizzle-orm/bun-sql"
import { config } from "@/config"
import * as schema from "./schemas"

const client = new SQL(config.DATABASE_URL)

/** Connects lazily, on the first query */
export const db = drizzle({ client, casing: "snake_case", schema })

export type Database = typeof db
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0]

export async function pingDatabase(): Promise<void> {
  await client`SELECT 1`
}

export async function closeDatabase(): Promise<void> {
  await client.close({ timeout: 5 })
}
