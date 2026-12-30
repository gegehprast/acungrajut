import path from "node:path"
import { SQL } from "bun"
import { drizzle } from "drizzle-orm/bun-sql"
import { migrate } from "drizzle-orm/bun-sql/migrator"

/** Create and migrate the test database, so tests work on a fresh checkout */
const url = new URL(process.env.DATABASE_URL ?? "")
const name = url.pathname.slice(1)
if (!name.endsWith("_test")) {
  throw new Error("Refusing to run: tests wipe the database")
}

const adminUrl = new URL(url)
adminUrl.pathname = "/postgres"
const admin = new SQL(adminUrl.href, { max: 1 })
const existing = await admin`SELECT 1 FROM pg_database WHERE datname = ${name}`
if (existing.length === 0) await admin.unsafe(`CREATE DATABASE "${name}"`)
await admin.close()

const client = new SQL(url.href, { max: 1 })
await migrate(drizzle({ client }), {
  migrationsFolder: path.join(import.meta.dir, "../drizzle"),
})
await client.close()
