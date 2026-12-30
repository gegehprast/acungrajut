import "@/types"
import { sql } from "drizzle-orm"
import { config } from "@/config"
import { redis } from "@/core/redis"
import { server } from "@/core/server"
import { db } from "@/db/client"
import {
  products,
  productVariants,
  shippingMethods,
  type UserRole,
  users,
} from "@/db/schemas"
import "@/routes"

if (!config.DATABASE_URL.endsWith("_test")) {
  throw new Error("Refusing to run: tests wipe the database")
}

let started = false

export async function startServer() {
  if (started) return
  await redis.connect()
  const result = await server.start()
  if (result.isErr()) throw result.error
  started = true
}

export async function resetData() {
  await db.execute(sql`
    truncate users, categories, products, media, carts, orders, vouchers,
      shipping_methods, pages, messages, store_settings, bank_accounts cascade
  `)
  await redis.send("FLUSHDB", [])
}

/** A browser-like client that keeps cookies */
export class Client {
  private cookies = new Map<string, string>()

  public async request<T = Record<string, unknown>>(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<{ status: number; data: T; headers: Headers }> {
    const isForm = body instanceof FormData
    const response = await fetch(`http://localhost:${config.PORT}${path}`, {
      method,
      headers: {
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
        Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        ...headers,
      },
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    })
    for (const line of response.headers.getSetCookie()) {
      const cookie = Bun.Cookie.parse(line)
      if (cookie.value) this.cookies.set(cookie.name, cookie.value)
      else this.cookies.delete(cookie.name)
    }
    const type = response.headers.get("content-type") ?? ""
    const data = type.includes("json")
      ? await response.json()
      : await response.text()
    return {
      status: response.status,
      data: data as T,
      headers: response.headers,
    }
  }

  public get = <T>(path: string) => this.request<T>("GET", path)
  public post = <T>(path: string, body: unknown = {}) =>
    this.request<T>("POST", path, body)
  public put = <T>(path: string, body: unknown) =>
    this.request<T>("PUT", path, body)

  public copy(): Client {
    const other = new Client()
    other.cookies = new Map(this.cookies)
    return other
  }
}

export async function signedIn(role: UserRole, email = `${role}@test.id`) {
  await db.insert(users).values({
    email,
    name: role,
    role,
    passwordHash: await Bun.password.hash("password123", {
      algorithm: "bcrypt",
      cost: 4,
    }),
  })
  const client = new Client()
  const { status } = await client.post("/api/auth/login", {
    email,
    password: "password123",
  })
  if (status !== 200) throw new Error(`Login returned ${status}`)
  return client
}

export async function createVariant(
  options: {
    price?: number
    stock?: number
    weightGrams?: number
    madeToOrder?: boolean
  } = {},
) {
  const slug = crypto.randomUUID()
  const [product] = await db
    .insert(products)
    .values({
      name: `Bag ${slug.slice(0, 4)}`,
      slug,
      status: "active",
      weightGrams: options.weightGrams ?? 500,
      madeToOrder: options.madeToOrder ?? false,
    })
    .returning()
  if (!product) throw new Error("No product")
  const [variant] = await db
    .insert(productVariants)
    .values({
      productId: product.id,
      sku: slug,
      price: options.price ?? 100_000,
      stock: options.stock ?? 10,
    })
    .returning()
  if (!variant) throw new Error("No variant")
  return { ...variant, slug }
}

export async function createShipping() {
  const [method] = await db
    .insert(shippingMethods)
    .values({ name: "Regular", basePrice: 15_000, pricePerKg: 10_000 })
    .returning()
  if (!method) throw new Error("No shipping method")
  return method
}

export async function stockOf(variantId: string): Promise<number> {
  const row = await db.query.productVariants.findFirst({
    where: (table, { eq }) => eq(table.id, variantId),
  })
  return row?.stock ?? -1
}

export const customerDetails = {
  email: "Budi@Example.com",
  recipient: "Budi",
  phone: "0812 3456 7890",
  addressLine: "Jl. Merdeka 1",
  city: "Bandung",
  province: "Jawa Barat",
  postalCode: "40111",
  note: "",
}

export async function pngFile(): Promise<File> {
  const { default: sharp } = await import("sharp")
  const data = await sharp({
    create: { width: 1000, height: 500, channels: 3, background: "#f06095" },
  })
    .png()
    .toBuffer()
  return new File([new Uint8Array(data)], "proof.png", { type: "image/png" })
}
