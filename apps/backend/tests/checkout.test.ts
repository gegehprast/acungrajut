import { beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { eq } from "drizzle-orm"
import { db } from "@/db/client"
import { orders, products, productVariants, vouchers } from "@/db/schemas"
import { cancelExpiredOrders } from "@/services/order.service"
import {
  Client,
  createShipping,
  createVariant,
  customerDetails,
  pngFile,
  resetData,
  signedIn,
  startServer,
  stockOf,
} from "./helpers"

interface Placed {
  number: string
  accessKey: string
}

let shippingMethodId: string

beforeAll(startServer)
beforeEach(async () => {
  await resetData()
  shippingMethodId = (await createShipping()).id
})

const add = (client: Client, variantId: string, quantity = 1) =>
  client.post("/api/cart/items", { variantId, quantity })

const checkout = (client: Client, expectedTotal: number, extra = {}) =>
  client.post<Placed>("/api/checkout", {
    ...customerDetails,
    shippingMethodId,
    expectedTotal,
    ...extra,
  })

async function placeOrder(quantity = 2) {
  const variant = await createVariant({ stock: 10, weightGrams: 100 })
  const client = new Client()
  await add(client, variant.id, quantity)
  const { data, status } = await checkout(client, 100_000 * quantity + 15_000)
  expect(status).toBe(200)
  return { ...data, variant, client }
}

describe("cart", () => {
  test("keeps a guest cart in a cookie and adds up quantities", async () => {
    const { id } = await createVariant()
    const client = new Client()
    await add(client, id, 2)
    await add(client, id, 1)
    const { data } = await client.get<{ count: number; subtotal: number }>(
      "/api/cart",
    )
    expect(data).toMatchObject({ count: 3, subtotal: 300_000 })
    expect((await new Client().get("/api/cart")).data).toMatchObject({
      count: 0,
    })
  })

  test("does not allow more than is in stock", async () => {
    const { id } = await createVariant({ stock: 2 })
    const client = new Client()
    await add(client, id, 2)
    expect((await add(client, id, 1)).status).toBe(409)
  })

  test("counts parallel adds", async () => {
    const { id } = await createVariant({ stock: 50 })
    const client = new Client()
    await add(client, id)
    await Promise.all(Array.from({ length: 10 }, () => add(client, id)))
    expect((await client.get("/api/cart")).data).toMatchObject({ count: 11 })
  })

  test("moves the guest cart into the account on login", async () => {
    const { id } = await createVariant()
    const first = await signedIn("customer")
    await add(first, id, 1)

    const guest = new Client()
    await add(guest, id, 2)
    await guest.post("/api/auth/login", {
      login: "customer@test.id",
      password: "password123",
    })
    expect((await guest.get("/api/cart")).data).toMatchObject({ count: 3 })
  })
})

describe("placing an order", () => {
  test("reserves stock, and empties the cart", async () => {
    const { number, accessKey, variant, client } = await placeOrder(2)
    expect(await stockOf(variant.id)).toBe(8)
    expect((await client.get("/api/cart")).data).toMatchObject({ count: 0 })

    const { data } = await new Client().get(
      `/api/orders/${number}?key=${accessKey}`,
    )
    expect(data).toMatchObject({
      status: "pending_payment",
      phone: "6281234567890",
      subtotal: 200_000,
      shippingCost: 15_000,
      total: 215_000,
    })
  })

  test("sells the last item only once", async () => {
    const { id } = await createVariant({ stock: 1 })
    const clients = Array.from({ length: 8 }, () => new Client())
    for (const client of clients) await add(client, id)

    const results = await Promise.all(
      clients.map((client) => checkout(client, 115_000)),
    )
    const statuses = results.map(({ status }) => status).toSorted()
    expect(statuses).toEqual([200, ...Array(7).fill(409)])
    expect(await stockOf(id)).toBe(0)
  })

  test("a double click creates one order", async () => {
    const { id } = await createVariant()
    const client = new Client()
    await add(client, id)
    const results = await Promise.all([
      checkout(client, 115_000),
      checkout(client.copy(), 115_000),
    ])
    expect(results.map(({ status }) => status).toSorted()).toEqual([200, 400])
    expect(await db.$count(orders)).toBe(1)
  })

  test("parallel orders with the same products don't deadlock", async () => {
    const a = await createVariant({ stock: 50 })
    const b = await createVariant({ stock: 50 })
    const clients = Array.from({ length: 10 }, () => new Client())
    for (const [index, client] of clients.entries()) {
      const pair = index % 2 ? [a, b] : [b, a]
      for (const { id } of pair) await add(client, id)
    }
    const results = await Promise.all(
      clients.map((client) => checkout(client, 215_000)),
    )
    expect(results.every(({ status }) => status === 200)).toBe(true)
    expect(await stockOf(a.id)).toBe(40)
  })

  test("refuses when the price changed, and keeps stock", async () => {
    const { id } = await createVariant()
    const client = new Client()
    await add(client, id)
    await db
      .update(productVariants)
      .set({ price: 120_000 })
      .where(eq(productVariants.id, id))
    expect((await checkout(client, 115_000)).status).toBe(409)
    expect(await stockOf(id)).toBe(10)
  })

  test("refuses products that were taken offline", async () => {
    const variant = await createVariant()
    const client = new Client()
    await add(client, variant.id)
    await db
      .update(products)
      .set({ status: "archived" })
      .where(eq(products.id, variant.productId))
    expect((await checkout(client, 115_000)).status).toBe(409)
    expect(await stockOf(variant.id)).toBe(10)
  })
})

describe("vouchers", () => {
  const createVoucher = (extra: Partial<typeof vouchers.$inferInsert> = {}) =>
    db
      .insert(vouchers)
      .values({ code: "HEMAT", type: "percent", value: 10, ...extra })
  const usedCount = async () => (await db.query.vouchers.findFirst())?.usedCount

  test("quote and order agree on the total", async () => {
    await createVoucher()
    const { id } = await createVariant()
    const client = new Client()
    await add(client, id)
    const quote = await client.post<{ total: number; discount: number }>(
      "/api/checkout/quote",
      { shippingMethodId, voucherCode: " hemat " },
    )
    expect(quote.data).toMatchObject({ discount: 10_000, total: 105_000 })
    const order = await checkout(client, quote.data.total, {
      voucherCode: "hemat",
    })
    expect(order.status).toBe(200)
    expect(await usedCount()).toBe(1)
  })

  test("the usage limit holds for parallel orders", async () => {
    await createVoucher({ usageLimit: 1 })
    const { id } = await createVariant()
    const clients = Array.from({ length: 4 }, () => new Client())
    for (const client of clients) await add(client, id)
    const results = await Promise.all(
      clients.map((client) =>
        checkout(client, 105_000, { voucherCode: "HEMAT" }),
      ),
    )
    expect(results.filter(({ status }) => status === 200)).toHaveLength(1)
    expect(await usedCount()).toBe(1)
    expect(await stockOf(id)).toBe(9)
  })

  test("cancelling gives the use back", async () => {
    await createVoucher({ usageLimit: 1 })
    const { id } = await createVariant()
    const client = new Client()
    await add(client, id)
    const { data } = await checkout(client, 105_000, { voucherCode: "HEMAT" })
    await client.post(`/api/orders/${data.number}/cancel?key=${data.accessKey}`)
    expect(await usedCount()).toBe(0)
  })
})

describe("order access", () => {
  test("needs the key, the owner or staff", async () => {
    const { number, accessKey } = await placeOrder()
    const other = await signedIn("customer")
    const staff = await signedIn("staff")
    const path = `/api/orders/${number}`

    expect((await new Client().get(path)).status).toBe(404)
    expect((await new Client().get(`${path}?key=wrong`)).status).toBe(404)
    expect((await other.get(path)).status).toBe(404)
    expect((await other.post(`${path}/cancel`)).status).toBe(404)
    expect((await staff.get(path)).status).toBe(200)

    const { data } = await new Client().get<Record<string, unknown>>(
      `${path}?key=${accessKey}`,
    )
    expect(data).not.toHaveProperty("accessKey")
    expect(data).not.toHaveProperty("paymentProof")
  })
})

describe("payment and shipping", () => {
  const upload = async (path: string, file?: File) => {
    const form = new FormData()
    form.set("file", file ?? (await pngFile()))
    return new Client().request("POST", path, form)
  }

  test("goes from proof to completed, with a message for each step", async () => {
    const { number, accessKey } = await placeOrder()
    const staff = await signedIn("staff")
    const proof = `/api/orders/${number}/payment-proof`
    const setStatus = (status: string, extra = {}) =>
      staff.post(`/api/admin/orders/${number}/status`, {
        status,
        note: "",
        ...extra,
      })

    const message = async () => {
      const { data } = await staff.get<{ customerMessage: string }>(
        `/api/admin/orders/${number}`,
      )
      return data.customerMessage
    }

    expect(await message()).toContain("Silakan transfer *Rp215.000*")
    expect(await message()).toContain(`/orders/${number}?key=${accessKey}`)
    expect((await upload(`${proof}?key=${accessKey}`)).status).toBe(200)
    expect((await upload(`${proof}?key=${accessKey}`)).status).toBe(409)
    expect((await new Client().get(proof)).status).toBe(404)
    const image = await staff.get(proof)
    expect(image.status).toBe(200)
    expect(image.headers.get("content-type")).toBe("image/webp")

    expect((await setStatus("shipped")).status).toBe(409)
    expect((await setStatus("processing")).status).toBe(200)
    expect(
      (await setStatus("shipped", { trackingNumber: "JNE123" })).status,
    ).toBe(200)
    expect(await message()).toContain("Nomor resi: JNE123")
    expect((await setStatus("cancelled")).status).toBe(409)
    await new Client().post(`/api/orders/${number}/received?key=${accessKey}`)

    const { data } = await staff.get(`/api/admin/orders/${number}`)
    expect(data).toMatchObject({
      status: "completed",
      trackingNumber: "JNE123",
    })
  })

  test("rejects files that are not images", async () => {
    const { number, accessKey } = await placeOrder()
    const fake = new File(["<script>alert(1)</script>"], "x.png", {
      type: "image/png",
    })
    const { status } = await upload(
      `/api/orders/${number}/payment-proof?key=${accessKey}`,
      fake,
    )
    expect(status).toBe(400)
  })

  test("staff can cancel a paid order, which restocks once", async () => {
    const { number, variant } = await placeOrder(2)
    const staff = await signedIn("staff")
    const cancel = () =>
      staff.post(`/api/admin/orders/${number}/status`, {
        status: "cancelled",
        note: "Refunded",
      })
    await staff.post(`/api/admin/orders/${number}/status`, {
      status: "processing",
      note: "",
    })
    const results = await Promise.all([cancel(), cancel()])
    expect(results.map(({ status }) => status).toSorted()).toEqual([200, 409])
    expect(await stockOf(variant.id)).toBe(10)
  })
})

describe("expiry", () => {
  test("cancels and restocks only overdue, unpaid orders", async () => {
    const overdue = await placeOrder(3)
    const recent = await placeOrder(1)
    await db
      .update(orders)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(orders.number, overdue.number))

    expect(await cancelExpiredOrders()).toBe(1)
    expect(await cancelExpiredOrders()).toBe(0)
    expect(await stockOf(overdue.variant.id)).toBe(10)
    expect(await stockOf(recent.variant.id)).toBe(9)
  })
})
