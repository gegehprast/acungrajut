import path from "node:path"
import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm"
import { attempt } from "@/core/attempt"
import { ConflictError, NotFoundError } from "@/core/errors"
import { publishAdminEvent } from "@/core/events"
import { likePattern, searchPhone } from "@/core/http"
import { db, type Transaction } from "@/db/client"
import {
  type CustomRequest,
  type CustomRequestStatus,
  customRequestPhotos,
  customRequests,
  media,
  orders,
  productImages,
  products,
  type QuoteItem,
  type User,
} from "@/db/schemas"
import { PRIVATE_DIR, storePrivateImage, toImage } from "./media.service"
import {
  announceOrder,
  type CheckoutInput,
  findShippingMethod,
  generateNumber,
  insertOrder,
  keysMatch,
  listActiveShippingMethods,
} from "./order.service"
import { shippingCost } from "./pricing"
import { randomToken } from "./session.service"
import { requestMessage } from "./whatsapp"

const MAX_PHOTOS = 6

// --- Customer --------------------------------------------------------------

export const createCustomRequest = (
  user: User | null,
  input: {
    name: string
    phone: string
    description: string
    quantity: number
    productSlug?: string
  },
) =>
  attempt("createCustomRequest", async () => {
    const { productSlug, ...values } = input
    const product = productSlug
      ? await db.query.products.findFirst({
          where: and(
            eq(products.slug, productSlug),
            eq(products.status, "active"),
          ),
        })
      : undefined
    const [request] = await db
      .insert(customRequests)
      .values({
        ...values,
        number: generateNumber("RC"),
        accessKey: randomToken(24),
        userId: user?.id,
        productId: product?.id,
      })
      .returning()
    if (!request) throw new Error("Insert returned no row")
    await publishAdminEvent({
      type: "custom_request",
      number: request.number,
      name: request.name,
    })
    return { number: request.number, accessKey: request.accessKey }
  })

/** Allowed for the owner, for staff, and with the key from the link in the chat */
async function findAccessible(
  number: string,
  user: User | null,
  key?: string,
): Promise<CustomRequest> {
  const request = await db.query.customRequests.findFirst({
    where: eq(customRequests.number, number),
  })
  const allowed =
    request &&
    ((user && (request.userId === user.id || user.role !== "customer")) ||
      (key && keysMatch(key, request.accessKey)))
  if (!allowed) throw new NotFoundError("Permintaan tidak ditemukan")
  return request
}

async function describe(request: CustomRequest) {
  const [photos, [product], [order]] = await Promise.all([
    db
      .select({ id: customRequestPhotos.id })
      .from(customRequestPhotos)
      .where(eq(customRequestPhotos.requestId, request.id))
      .orderBy(asc(customRequestPhotos.createdAt)),
    request.productId
      ? db
          .select({ name: products.name, slug: products.slug, image: media })
          .from(products)
          .leftJoin(productImages, eq(productImages.productId, products.id))
          .leftJoin(media, eq(media.id, productImages.mediaId))
          .where(eq(products.id, request.productId))
          .orderBy(asc(productImages.position))
          .limit(1)
      : [],
    request.orderId
      ? db
          .select({ number: orders.number, accessKey: orders.accessKey })
          .from(orders)
          .where(eq(orders.id, request.orderId))
      : [],
  ])
  return {
    number: request.number,
    status: request.status,
    name: request.name,
    phone: request.phone,
    description: request.description,
    quantity: request.quantity,
    quote: request.quote,
    shopNote: request.shopNote,
    createdAt: request.createdAt,
    photoIds: photos.map(({ id }) => id),
    product: product
      ? { ...product, image: product.image && toImage(product.image) }
      : null,
    // Whoever may see the request may also see the order made from it
    order: order ?? null,
  }
}

const quoteTotal = (quote: QuoteItem[]) =>
  quote.reduce((sum, item) => sum + item.price * item.quantity, 0)

const quoteWeight = (quote: QuoteItem[]) =>
  quote.reduce((sum, item) => sum + item.weightGrams * item.quantity, 0)

const summarize = (request: CustomRequest) => ({
  ...request,
  total: request.quote.length > 0 ? quoteTotal(request.quote) : null,
})

async function shippingOptionsFor(request: CustomRequest) {
  if (request.status !== "quoted") return []
  const methods = await listActiveShippingMethods()
  return methods.map((method) => ({
    id: method.id,
    name: method.name,
    description: method.description,
    cost: shippingCost(method, quoteWeight(request.quote)),
  }))
}

export const getCustomRequest = (
  number: string,
  user: User | null,
  key?: string,
) =>
  attempt("getCustomRequest", async () => {
    const request = await findAccessible(number, user, key)
    const [detail, shippingOptions] = await Promise.all([
      describe(request),
      shippingOptionsFor(request),
    ])
    return { ...detail, shippingOptions }
  })

export const listUserRequests = (userId: string) =>
  attempt("listUserRequests", async () => {
    const rows = await db
      .select()
      .from(customRequests)
      .where(eq(customRequests.userId, userId))
      .orderBy(desc(customRequests.createdAt))
      .limit(200)
    return rows.map(summarize)
  })

export const addRequestPhoto = (
  number: string,
  user: User | null,
  key: string | undefined,
  file: File,
) =>
  attempt("addRequestPhoto", async () => {
    const { id } = await findAccessible(number, user, key)
    const stored = await storePrivateImage(file)
    await db.transaction(async (tx) => {
      // Locked, so parallel uploads can't exceed the limit
      const request = await lock(tx, id)
      requireStatus(request, ["new", "quoted"])
      const [photos] = await tx
        .select({ total: count() })
        .from(customRequestPhotos)
        .where(eq(customRequestPhotos.requestId, id))
      if ((photos?.total ?? 0) >= MAX_PHOTOS) {
        throw new ConflictError(`Paling banyak ${MAX_PHOTOS} foto`)
      }
      await tx
        .insert(customRequestPhotos)
        .values({ requestId: id, file: stored })
    })
  })

export const getRequestPhotoPath = (
  number: string,
  photoId: string,
  user: User | null,
  key?: string,
) =>
  attempt("getRequestPhotoPath", async () => {
    const request = await findAccessible(number, user, key)
    const photo = await db.query.customRequestPhotos.findFirst({
      where: and(
        eq(customRequestPhotos.id, photoId),
        eq(customRequestPhotos.requestId, request.id),
      ),
    })
    if (!photo) throw new NotFoundError("Foto tidak ditemukan")
    return path.join(PRIVATE_DIR, photo.file)
  })

async function lock(tx: Transaction, id: string): Promise<CustomRequest> {
  const [request] = await tx
    .select()
    .from(customRequests)
    .where(eq(customRequests.id, id))
    .for("update")
  if (!request) throw new NotFoundError("Permintaan tidak ditemukan")
  return request
}

function requireStatus(
  request: CustomRequest,
  allowed: CustomRequestStatus[],
): void {
  if (!allowed.includes(request.status)) {
    throw new ConflictError(
      "Permintaan ini baru saja berubah. Silakan muat ulang halaman.",
    )
  }
}

async function changeRequest(
  id: string,
  from: CustomRequestStatus[],
  values: Partial<typeof customRequests.$inferInsert>,
): Promise<CustomRequest> {
  return db.transaction(async (tx) => {
    requireStatus(await lock(tx, id), from)
    const [updated] = await tx
      .update(customRequests)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(customRequests.id, id))
      .returning()
    if (!updated) throw new Error("Update returned no row")
    return updated
  })
}

export const cancelCustomRequest = (
  number: string,
  user: User | null,
  key?: string,
) =>
  attempt("cancelCustomRequest", async () => {
    const { id } = await findAccessible(number, user, key)
    await changeRequest(id, ["new", "quoted"], { status: "cancelled" })
  })

/** Accept the quote: this makes a normal order, paid like any other */
export const orderCustomRequest = (
  number: string,
  user: User | null,
  key: string | undefined,
  input: Omit<CheckoutInput, "voucherCode">,
) =>
  attempt("orderCustomRequest", async () => {
    const { id } = await findAccessible(number, user, key)
    const { shippingMethodId, expectedTotal, ...contact } = input
    const order = await db.transaction(async (tx) => {
      const request = await lock(tx, id)
      requireStatus(request, ["quoted"])
      const { quote } = request
      if (quote.length === 0) throw new Error("A quote has no lines")
      const method = await findShippingMethod(tx, shippingMethodId)
      const { product } = await describe(request)

      const created = await insertOrder(tx, {
        contact,
        user,
        shippingMethod: method.name,
        shippingCost: shippingCost(method, quoteWeight(quote)),
        subtotal: quoteTotal(quote),
        discount: 0,
        expectedTotal,
        items: quote.map(({ title, price, quantity }) => ({
          productId: request.productId,
          productName: title,
          productSlug: product?.slug ?? "",
          variantName: "Custom",
          sku: request.number,
          imageId: product?.image?.id,
          price,
          quantity,
        })),
      })
      await tx
        .update(customRequests)
        .set({ status: "ordered", orderId: created.id, updatedAt: new Date() })
        .where(eq(customRequests.id, id))
      return created
    })
    await announceOrder(order)
    return { number: order.number, accessKey: order.accessKey }
  })

// --- Admin -----------------------------------------------------------------

export const listCustomRequests = (query: {
  page: number
  pageSize: number
  search?: string
  status?: CustomRequestStatus
}) =>
  attempt("listCustomRequests", async () => {
    const pattern = query.search && likePattern(query.search)
    const where = and(
      query.status ? eq(customRequests.status, query.status) : undefined,
      pattern
        ? or(
            ilike(customRequests.number, pattern),
            ilike(customRequests.name, pattern),
            searchPhone(customRequests.phone, query.search ?? ""),
            ilike(customRequests.description, pattern),
          )
        : undefined,
    )
    const [items, [totals]] = await Promise.all([
      db
        .select()
        .from(customRequests)
        .where(where)
        // Unanswered ones first
        .orderBy(
          sql`(${customRequests.status} = 'new') desc`,
          desc(customRequests.createdAt),
        )
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      db.select({ total: count() }).from(customRequests).where(where),
    ])
    return {
      items: items.map(summarize),
      total: totals?.total ?? 0,
      page: query.page,
      pageSize: query.pageSize,
    }
  })

export const getAdminCustomRequest = (number: string, staff: User) =>
  attempt("getAdminCustomRequest", async () => {
    const request = await findAccessible(number, staff)
    const [detail, customerMessage] = await Promise.all([
      describe(request),
      requestMessage(request),
    ])
    return { ...detail, shippingOptions: [], customerMessage }
  })

export const quoteCustomRequest = (
  number: string,
  staff: User,
  input: { items: QuoteItem[]; shopNote: string },
) =>
  attempt("quoteCustomRequest", async () => {
    const { id } = await findAccessible(number, staff)
    await changeRequest(id, ["new", "quoted", "declined"], {
      status: "quoted",
      quote: input.items,
      shopNote: input.shopNote,
    })
  })

export const declineCustomRequest = (
  number: string,
  staff: User,
  shopNote: string,
) =>
  attempt("declineCustomRequest", async () => {
    const { id } = await findAccessible(number, staff)
    await changeRequest(id, ["new", "quoted"], {
      status: "declined",
      shopNote,
    })
  })
