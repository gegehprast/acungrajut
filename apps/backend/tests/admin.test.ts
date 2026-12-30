import { beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { eq } from "drizzle-orm"
import { config } from "@/config"
import { server } from "@/core/server"
import { db } from "@/db/client"
import { productVariants } from "@/db/schemas"
import {
  Client,
  createVariant,
  pngFile,
  resetData,
  signedIn,
  startServer,
  stockOf,
} from "./helpers"

beforeAll(startServer)
beforeEach(resetData)

describe("access", () => {
  test("every admin route rejects guests and customers", async () => {
    const customer = await signedIn("customer")
    const routes = server.http.getRoutes().unwrap()
    const adminRoutes = routes.filter(({ path }) =>
      path.startsWith("/api/admin/"),
    )
    expect(adminRoutes.length).toBeGreaterThan(30)

    for (const { method, path } of adminRoutes) {
      const url = path.replace(/:\w+/g, crypto.randomUUID())
      const guest = await new Client().request(method, url)
      const other = await customer.request(method, url)
      // Bodies are validated first, so 400 is also a refusal
      expect([400, 401]).toContain(guest.status)
      expect([400, 403]).toContain(other.status)
    }
  })

  test("staff can't manage users or settings", async () => {
    const staff = await signedIn("staff")
    expect((await staff.get("/api/admin/products")).status).toBe(200)
    expect((await staff.get("/api/admin/users")).status).toBe(403)
    expect((await staff.get("/api/admin/settings")).status).toBe(403)
  })

  test("contact details appear in the shop", async () => {
    const admin = await signedIn("admin")
    const { data } = await admin.get<{
      settings: Record<string, unknown>
      bankAccounts: { bank: string; number: string; holder: string }[]
    }>("/api/admin/settings")
    const openingHours = "Senin sampai Sabtu, 09.00 sampai 17.00"
    const { status } = await admin.put("/api/admin/settings", {
      ...data,
      settings: { ...data.settings, storeName: "Toko", openingHours },
    })
    expect(status).toBe(200)
    const shop = await new Client().get<{ store: { openingHours: string } }>(
      "/api/storefront",
    )
    expect(shop.data.store.openingHours).toBe(openingHours)
  })

  test("disabling a user ends their session at once", async () => {
    const admin = await signedIn("admin")
    const customer = await signedIn("customer")
    const { data } = await customer.get<{ user: { id: string } }>(
      "/api/auth/session",
    )
    const { status } = await admin.put(`/api/admin/users/${data.user.id}`, {
      role: "customer",
      disabled: true,
    })
    expect(status).toBe(200)
    expect((await customer.get("/api/auth/session")).data).toEqual({
      user: null,
    })
  })

  test("admins can't lock themselves out", async () => {
    const admin = await signedIn("admin")
    const { data } = await admin.get<{ user: { id: string } }>(
      "/api/auth/session",
    )
    const { status } = await admin.put(`/api/admin/users/${data.user.id}`, {
      role: "customer",
      disabled: false,
    })
    expect(status).toBe(409)
  })
})

describe("sessions", () => {
  test("requests from other sites are refused", async () => {
    const admin = await signedIn("admin")
    const { status } = await admin.request(
      "POST",
      "/api/auth/logout",
      {},
      {
        Origin: "https://evil.example",
      },
    )
    expect(status).toBe(403)
  })

  test("password reset works once and signs out everywhere", async () => {
    const customer = await signedIn("customer")
    const { data: session } = await customer.get<{ user: { id: string } }>(
      "/api/auth/session",
    )
    const path = `/api/admin/users/${session.user.id}/password-link`
    expect((await (await signedIn("staff")).post(path)).status).toBe(403)
    const admin = await signedIn("admin")
    const { data } = await admin.post<{ url: string }>(path)
    const token = /token=([\w-]+)/.exec(data.url)?.[1]
    const reset = () =>
      new Client().post("/api/auth/reset-password", {
        token,
        password: "new-password-1",
      })

    expect((await reset()).status).toBe(200)
    expect((await reset()).status).toBe(400)
    expect((await customer.get("/api/auth/session")).data).toEqual({
      user: null,
    })
    const login = await new Client().post("/api/auth/login", {
      login: "customer@test.id",
      password: "new-password-1",
    })
    expect(login.status).toBe(200)
  })

  test("customers sign in with their number, however it is written", async () => {
    const client = new Client()
    const account = { name: "Budi", password: "password123" }
    const register = (phone: string) =>
      client.post("/api/auth/register", { ...account, phone })
    expect((await register("0812-3456-7890")).status).toBe(200)
    expect((await register("+62 812 3456 7890")).status).toBe(409)
    for (const login of ["081234567890", "+6281234567890", "81234567890"]) {
      const { status } = await new Client().post("/api/auth/login", {
        login,
        password: "password123",
      })
      expect(status).toBe(200)
    }

    // The number is their only way in
    const removed = await client.put("/api/account/profile", {
      name: "Budi",
      phone: "",
    })
    expect(removed.status).toBe(400)
    const admin = await signedIn("admin")
    const taken = await admin.put("/api/account/profile", {
      name: "Admin",
      phone: "081234567890",
    })
    expect(taken.status).toBe(409)

    const found = await admin.get("/api/admin/users?search=0812%203456")
    expect(found.data).toMatchObject({ total: 1 })
  })

  test("password guessing is limited per account", async () => {
    await signedIn("customer")
    const attempt = () =>
      new Client().post("/api/auth/login", {
        login: "customer@test.id",
        password: "wrong",
      })
    for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(401)
    const blocked = await attempt()
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0)
  })

  test("the live feed only accepts staff", async () => {
    const connect = (cookie: string) =>
      new Promise<string>((resolve) => {
        const ws = new WebSocket(`ws://localhost:${config.PORT}/ws/admin`, {
          headers: { Cookie: cookie },
        } as unknown as string)
        ws.onopen = () => {
          ws.close()
          resolve("open")
        }
        ws.onerror = () => resolve("refused")
      })
    const cookieFor = async (role: "customer" | "staff") => {
      await signedIn(role)
      const { headers } = await new Client().post("/api/auth/login", {
        login: `${role}@test.id`,
        password: "password123",
      })
      return headers.getSetCookie().join("; ")
    }
    expect(await connect("")).toBe("refused")
    expect(await connect(await cookieFor("customer"))).toBe("refused")
    expect(await connect(await cookieFor("staff"))).toBe("open")
  })
})

describe("catalog", () => {
  const productBody = {
    name: "New bag",
    slug: "new-bag",
    description: "",
    categoryId: null,
    status: "active",
    featured: true,
    material: "",
    dimensions: "",
    weightGrams: 100,
    madeToOrder: false,
    imageIds: [] as string[],
    variants: [
      {
        name: "",
        sku: "",
        price: 50_000,
        compareAtPrice: null,
        stock: 3,
        mediaId: null,
      },
    ],
  }

  test("create with an image, then see it in the shop", async () => {
    const staff = await signedIn("staff")
    // Fill the cache, to check that saving invalidates it
    await staff.get("/api/home")

    const form = new FormData()
    form.set("file", await pngFile())
    const upload = await staff.request<{
      id: string
      image: { srcSet: string }
    }>("POST", "/api/admin/media", form)
    expect(upload.status).toBe(200)
    expect(upload.data.image.srcSet).toContain("320w")
    expect(upload.data.image.srcSet).not.toContain("1600w")

    const created = await staff.post("/api/admin/products", {
      ...productBody,
      imageIds: [upload.data.id],
    })
    expect(created.status).toBe(200)

    const home = await new Client().get<{
      featured: Array<{ slug: string; images: Array<{ src: string }> }>
    }>("/api/home")
    expect(home.data.featured[0]?.slug).toBe("new-bag")
    const image = await new Client().get(
      home.data.featured[0]?.images[0]?.src ?? "",
    )
    expect(image.status).toBe(200)
  })

  test("a product can't be sold for nothing by accident", async () => {
    const staff = await signedIn("staff")
    const { status } = await staff.post("/api/admin/products", {
      ...productBody,
      variants: productBody.variants.map((item) => ({ ...item, price: 0 })),
    })
    expect(status).toBe(400)
  })

  test("a slug can only be used once", async () => {
    const staff = await signedIn("staff")
    await staff.post("/api/admin/products", productBody)
    const again = await staff.post("/api/admin/products", productBody)
    expect(again.status).toBe(409)
  })

  test("saving keeps sales made while the editor was open", async () => {
    const staff = await signedIn("staff")
    const variant = await createVariant({ stock: 10 })
    // Two are sold while the editor, opened at 10, is raising stock to 15
    await db
      .update(productVariants)
      .set({ stock: 8 })
      .where(eq(productVariants.id, variant.id))
    const { status } = await staff.put(
      `/api/admin/products/${variant.productId}`,
      {
        ...productBody,
        variants: [
          {
            ...productBody.variants[0],
            id: variant.id,
            stock: 15,
            previousStock: 10,
          },
        ],
      },
    )
    expect(status).toBe(200)
    expect(await stockOf(variant.id)).toBe(13)
  })

  test("drafts are hidden from the shop", async () => {
    const staff = await signedIn("staff")
    await staff.post("/api/admin/products", { ...productBody, status: "draft" })
    const client = new Client()
    expect((await client.get("/api/products/new-bag")).status).toBe(404)
    expect((await client.get("/api/products")).data).toMatchObject({ total: 0 })
  })

  test("search treats wildcards literally", async () => {
    await createVariant()
    const { data } = await new Client().get("/api/products?search=%25")
    expect(data).toMatchObject({ total: 0 })
  })

  test("uploads can't be used to read other files", async () => {
    for (const path of [
      "/uploads/..%2f..%2fpackage.json",
      "/uploads/%2e%2e/private/x",
    ]) {
      expect((await new Client().get(path)).status).toBe(404)
    }
  })
})
