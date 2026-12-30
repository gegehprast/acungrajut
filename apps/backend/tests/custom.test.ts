import { beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { sql } from "drizzle-orm"
import { db } from "@/db/client"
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

interface Created {
  number: string
  accessKey: string
}

let shippingMethodId: string

beforeAll(startServer)
beforeEach(async () => {
  await resetData()
  shippingMethodId = (await createShipping()).id
})

async function request(extra = {}) {
  const guest = new Client()
  const { data, status } = await guest.post<Created>("/api/custom-requests", {
    name: "Budi",
    phone: "081234567890",
    description: "Topi rajut biru, ukuran kepala 56 cm",
    quantity: 2,
    ...extra,
  })
  expect(status).toBe(200)
  const base = `/api/custom-requests/${data.number}`
  return { ...data, guest, base, key: `?key=${data.accessKey}` }
}

const quote = {
  items: [
    { title: "Topi rajut biru", quantity: 2, price: 120_000, weightGrams: 600 },
  ],
  shopNote: "Selesai dalam 7 hari",
}

const quoteFor = (staff: Client, number: string, body = quote) =>
  staff.post(`/api/admin/custom-requests/${number}/quote`, body)

// 2 pieces of 600 g are 2 kg: 15.000 + 10.000
const total = 240_000 + 25_000

describe("custom requests", () => {
  test("from request to quote to order", async () => {
    const staff = await signedIn("staff")
    const { guest, base, key, number } = await request()
    const order = { ...customerDetails, shippingMethodId, expectedTotal: total }

    // Nothing to accept yet
    expect((await guest.post(`${base}/order${key}`, order)).status).toBe(409)

    expect((await quoteFor(staff, number)).status).toBe(200)
    const quoted = await guest.get(base + key)
    expect(quoted.data).not.toHaveProperty("customerMessage")
    const { data: admin } = await staff.get<{ customerMessage: string }>(
      `/api/admin/custom-requests/${number}`,
    )
    expect(admin.customerMessage).toContain("2 x Rp120.000")
    expect(admin.customerMessage).toContain(`/custom/${number}${key}`)
    expect(quoted.data).toMatchObject({
      status: "quoted",
      quote: quote.items,
      shippingOptions: [{ cost: 25_000 }],
    })

    // A double click makes one order
    const placed = await Promise.all([
      guest.post<Created>(`${base}/order${key}`, order),
      guest.post<Created>(`${base}/order${key}`, order),
    ])
    expect(placed.map(({ status }) => status).sort()).toEqual([200, 409])
    const created = placed.find(({ status }) => status === 200)?.data
    const view = await guest.get(
      `/api/orders/${created?.number}?key=${created?.accessKey}`,
    )
    expect(view.data).toMatchObject({
      total,
      items: [{ productName: "Topi rajut biru", quantity: 2 }],
    })
  })

  test("several variations become one order", async () => {
    const staff = await signedIn("staff")
    const { guest, base, key, number } = await request()
    const items = [
      { title: "Tanpa mawar", quantity: 1, price: 250_000, weightGrams: 400 },
      { title: "Warna oranye", quantity: 2, price: 265_000, weightGrams: 450 },
    ]
    expect(
      (await quoteFor(staff, number, { items: [], shopNote: "" })).status,
    ).toBe(400)
    await quoteFor(staff, number, { items, shopNote: "" })
    const [stored] = await db.execute<{ type: string }>(
      sql`select jsonb_typeof(quote) as type from custom_requests`,
    )
    expect(stored?.type).toBe("array")
    const { data: admin } = await staff.get<{ customerMessage: string }>(
      `/api/admin/custom-requests/${number}`,
    )
    expect(admin.customerMessage).toContain("*Tanpa mawar*\n1 x Rp250.000")
    expect(admin.customerMessage).toContain("*Warna oranye*\n2 x Rp265.000")
    expect(admin.customerMessage).toContain("Total Rp780.000")
    expect((await staff.get("/api/admin/custom-requests")).data).toMatchObject({
      items: [{ total: 780_000 }],
    })

    // 1300 g are 2 kg: 15.000 + 10.000
    const { data, status } = await guest.post<Created>(`${base}/order${key}`, {
      ...customerDetails,
      shippingMethodId,
      expectedTotal: 780_000 + 25_000,
    })
    expect(status).toBe(200)
    const order = await guest.get(
      `/api/orders/${data.number}?key=${data.accessKey}`,
    )
    expect(order.data).toMatchObject({
      total: 805_000,
      items: [
        { productName: "Tanpa mawar", quantity: 1, price: 250_000 },
        { productName: "Warna oranye", quantity: 2, price: 265_000 },
      ],
    })
  })

  test("a changed quote is not accepted unseen", async () => {
    const staff = await signedIn("staff")
    const { guest, base, key, number } = await request()
    await quoteFor(staff, number)
    await quoteFor(staff, number, {
      ...quote,
      items: quote.items.map((item) => ({ ...item, price: 150_000 })),
    })
    const { status } = await guest.post(`${base}/order${key}`, {
      ...customerDetails,
      shippingMethodId,
      expectedTotal: total,
    })
    expect(status).toBe(409)
  })

  test("the quote can be accepted again after cancelling the order", async () => {
    const staff = await signedIn("staff")
    const { guest, base, key, number } = await request()
    await quoteFor(staff, number)
    const { data } = await guest.post<Created>(`${base}/order${key}`, {
      ...customerDetails,
      shippingMethodId,
      expectedTotal: total,
    })
    await guest.post(`/api/orders/${data.number}/cancel?key=${data.accessKey}`)
    expect((await guest.get(base + key)).data).toMatchObject({
      status: "quoted",
      order: null,
    })
  })

  test("photos are private and limited", async () => {
    const { guest, base, key } = await request()
    const upload = async () => {
      const form = new FormData()
      form.set("file", await pngFile())
      return (await guest.request("POST", `${base}/photos${key}`, form)).status
    }
    const results = await Promise.all(Array.from({ length: 8 }, upload))
    expect(results.filter((status) => status === 200)).toHaveLength(6)

    const { data } = await guest.get<{ photoIds: string[] }>(base + key)
    const photo = `${base}/photos/${data.photoIds[0]}`
    expect((await guest.get(photo + key)).status).toBe(200)
    expect((await guest.get(photo)).status).toBe(404)
    expect((await guest.get(base)).status).toBe(404)
    expect((await (await signedIn("customer")).get(base)).status).toBe(404)
  })

  test("declining and cancelling end the request", async () => {
    const staff = await signedIn("staff")
    const first = await request()
    await staff.post(`/api/admin/custom-requests/${first.number}/decline`, {
      shopNote: "Benangnya tidak ada",
    })
    expect((await first.guest.get(first.base + first.key)).data).toMatchObject({
      status: "declined",
      shopNote: "Benangnya tidak ada",
    })

    const second = await request()
    await second.guest.post(`${second.base}/cancel${second.key}`)
    expect((await quoteFor(staff, second.number)).status).toBe(409)
  })
})

describe("made to order", () => {
  test("uses what is in stock and makes the rest", async () => {
    const { id } = await createVariant({
      stock: 1,
      madeToOrder: true,
      weightGrams: 100,
    })
    const client = new Client()
    await client.post("/api/cart/items", { variantId: id, quantity: 3 })
    const { data, status } = await client.post<Created>("/api/checkout", {
      ...customerDetails,
      shippingMethodId,
      expectedTotal: 315_000,
    })
    expect(status).toBe(200)
    expect(await stockOf(id)).toBe(0)

    // Only the finished one goes back
    await client.post(`/api/orders/${data.number}/cancel?key=${data.accessKey}`)
    expect(await stockOf(id)).toBe(1)
  })
})
