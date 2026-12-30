import path from "node:path"
import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm"
import { config } from "@/config"
import { attempt } from "@/core/attempt"
import { ConflictError, NotFoundError } from "@/core/errors"
import { publishAdminEvent } from "@/core/events"
import { likePattern } from "@/core/http"
import { logger } from "@/core/logger"
import { enqueueEmail } from "@/core/queue"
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
  type User,
} from "@/db/schemas"
import { getStoreSettings } from "./content.service"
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
import { formatRupiah, shippingCost } from "./pricing"
import { randomToken } from "./session.service"

const MAX_PHOTOS = 6

// --- Emails ----------------------------------------------------------------

/** Never throws: the request itself is already saved */
async function sendRequestEmail(
  request: CustomRequest,
  kind: "received" | "quoted" | "declined",
): Promise<void> {
  try {
    const link = `${config.APP_URL}/custom/${request.number}?key=${request.accessKey}`
    const note = request.shopNote ? `\n\n${request.shopNote}` : ""
    const price = formatRupiah(request.price ?? 0)
    const content = {
      received: {
        subject: `Permintaan custom ${request.number} kami terima`,
        body: "Terima kasih! Permintaan Anda sudah kami terima. Kami akan mempelajarinya dan mengirimkan penawaran harga lewat email.",
      },
      quoted: {
        subject: `Penawaran untuk permintaan ${request.number}`,
        body: `Kami bisa membuatkannya untuk Anda:\n\n  ${request.title}\n  ${request.quantity} x ${price}, belum termasuk ongkos kirim${note}\n\nBuka halaman permintaan Anda untuk menyetujui harga ini dan memesan.`,
      },
      declined: {
        subject: `Tentang permintaan ${request.number}`,
        body: `Mohon maaf, kami belum bisa mengerjakan permintaan Anda.${note}`,
      },
    }[kind]
    const settings = await getStoreSettings()
    await enqueueEmail({
      to: request.email,
      subject: content.subject,
      text: `Halo ${request.name},\n\n${content.body}\n\nLihat permintaan Anda: ${link}\n\n${settings.storeName}`,
    })
    if (kind === "received" && settings.email) {
      await enqueueEmail({
        to: settings.email,
        subject: `Permintaan custom baru dari ${request.name}`,
        text: `${request.description}\n\nJumlah: ${request.quantity}\n\n${config.APP_URL}/admin/custom/${request.number}`,
      })
    }
  } catch (error) {
    logger.error("Could not prepare custom request email", {
      request: request.number,
      kind,
      error,
    })
  }
}

// --- Customer --------------------------------------------------------------

export const createCustomRequest = (
  user: User | null,
  input: {
    name: string
    email: string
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
    await Promise.all([
      sendRequestEmail(request, "received"),
      publishAdminEvent({
        type: "custom_request",
        number: request.number,
        name: request.name,
      }),
    ])
    return { number: request.number, accessKey: request.accessKey }
  })

/** Allowed for the owner, for staff, and with the key from the email link */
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
    email: request.email,
    phone: request.phone,
    description: request.description,
    quantity: request.quantity,
    title: request.title,
    price: request.price,
    weightGrams: request.weightGrams,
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

async function shippingOptionsFor(request: CustomRequest) {
  if (request.status !== "quoted") return []
  const methods = await listActiveShippingMethods()
  return methods.map((method) => ({
    id: method.id,
    name: method.name,
    description: method.description,
    cost: shippingCost(method, request.weightGrams * request.quantity),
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
  attempt("listUserRequests", async () =>
    db
      .select()
      .from(customRequests)
      .where(eq(customRequests.userId, userId))
      .orderBy(desc(customRequests.createdAt))
      .limit(200),
  )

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
      if (request.price === null) throw new Error("A quote has no price")
      const method = await findShippingMethod(tx, shippingMethodId)
      const { product } = await describe(request)

      const created = await insertOrder(tx, {
        contact,
        user,
        shippingMethod: method.name,
        shippingCost: shippingCost(
          method,
          request.weightGrams * request.quantity,
        ),
        subtotal: request.price * request.quantity,
        discount: 0,
        expectedTotal,
        items: [
          {
            productId: request.productId,
            productName: request.title,
            productSlug: product?.slug ?? "",
            variantName: "Custom",
            sku: request.number,
            imageId: product?.image?.id,
            price: request.price,
            quantity: request.quantity,
          },
        ],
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
            ilike(customRequests.email, pattern),
            ilike(customRequests.phone, pattern),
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
      items,
      total: totals?.total ?? 0,
      page: query.page,
      pageSize: query.pageSize,
    }
  })

export const quoteCustomRequest = (
  number: string,
  staff: User,
  input: {
    title: string
    price: number
    weightGrams: number
    shopNote: string
  },
) =>
  attempt("quoteCustomRequest", async () => {
    const { id } = await findAccessible(number, staff)
    const request = await changeRequest(id, ["new", "quoted", "declined"], {
      ...input,
      status: "quoted",
    })
    await sendRequestEmail(request, "quoted")
  })

export const declineCustomRequest = (
  number: string,
  staff: User,
  shopNote: string,
) =>
  attempt("declineCustomRequest", async () => {
    const { id } = await findAccessible(number, staff)
    const request = await changeRequest(id, ["new", "quoted"], {
      status: "declined",
      shopNote,
    })
    await sendRequestEmail(request, "declined")
  })
