import { createRoute } from "@bunkit/server"
import { z } from "zod"
import {
  DateTime,
  OkSchema,
  PageQuery,
  paginated,
  SESSION_AUTH,
  Slug,
  send,
  sendOk,
  validId,
} from "@/core/http"
import { productStatus, userRole, voucherType } from "@/db/schemas"
import {
  currentUser,
  requireAdmin,
  requireStaff,
} from "@/middlewares/auth.middleware"
import { listUsers, updateUserAccess } from "@/services/account.service"
import {
  deleteShippingMethod,
  deleteVoucher,
  getDashboard,
  listShippingMethods,
  listVouchers,
  saveShippingMethod,
  saveVoucher,
} from "@/services/admin.service"
import {
  deleteCategory,
  deleteProduct,
  getAdminProduct,
  listAdminProducts,
  saveCategory,
  saveProduct,
} from "@/services/catalog.service"
import {
  deleteMessage,
  deletePage,
  getAdminSettings,
  listMessages,
  listPages,
  markMessage,
  replaceGallery,
  replaceSlides,
  savePage,
  saveSettings,
} from "@/services/content.service"
import {
  deleteMedia,
  listMedia,
  toImage,
  updateMedia,
  uploadMedia,
} from "@/services/media.service"
import {
  getAdminOrder,
  listAdminOrders,
  updateOrderStatus,
} from "@/services/order.service"
import {
  BankAccountSchema,
  ImageSchema,
  OrderBaseSchema,
  OrderEventSchema,
  OrderStatusSchema,
  OrderSummarySchema,
  PageSchema,
  Phone,
  ProductCardSchema,
  RequiredText,
  Rupiah,
} from "./schemas"

const IdSchema = z.object({ id: z.string() })
const Position = z.number().int().min(0).max(100_000)
const optionalText = (max: number) => z.string().trim().max(max)

createRoute("GET", "/api/admin/dashboard")
  .openapi({ operationId: "getDashboard", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .response(
    z.object({
      daily: z.array(
        z.object({
          day: z.string(),
          revenue: z.number(),
          orders: z.number(),
        }),
      ),
      toReview: z.number(),
      toShip: z.number(),
      awaitingPayment: z.number(),
      unreadMessages: z.number(),
      newRequests: z.number(),
      lowStock: z.array(
        z.object({
          productId: z.string(),
          productName: z.string(),
          variantName: z.string(),
          stock: z.number(),
        }),
      ),
      topProducts: z.array(
        z.object({
          productName: z.string(),
          quantity: z.number(),
          revenue: z.number(),
        }),
      ),
    }),
  )
  .handler(async ({ res }) => send(res, await getDashboard()))

// --- Products --------------------------------------------------------------

const ProductStatusSchema = z.enum(productStatus.enumValues)

const ProductBody = z.object({
  name: RequiredText(200),
  slug: Slug,
  description: optionalText(20_000),
  categoryId: z.uuid().nullable(),
  status: ProductStatusSchema,
  featured: z.boolean(),
  material: optionalText(200),
  dimensions: optionalText(200),
  weightGrams: z.number().int().min(0).max(1_000_000),
  madeToOrder: z.boolean(),
  imageIds: z.array(z.uuid()).max(20),
  variants: z
    .array(
      z.object({
        id: z.uuid().optional(),
        name: optionalText(100),
        sku: optionalText(60),
        price: Rupiah.min(1, "Isi harganya"),
        compareAtPrice: Rupiah.nullable(),
        stock: z.number().int().min(0).max(1_000_000),
        previousStock: z.number().int().min(0).optional().meta({
          description:
            "Stock when the editor was opened. Sales since then are kept.",
        }),
        mediaId: z.uuid().nullable(),
      }),
    )
    .min(1, "Tambahkan minimal satu varian")
    .max(100),
})

createRoute("GET", "/api/admin/products")
  .openapi({ operationId: "adminListProducts", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .query(PageQuery.extend({ status: ProductStatusSchema.optional() }))
  .response(
    paginated(
      ProductCardSchema.extend({
        status: ProductStatusSchema,
        featured: z.boolean(),
        stock: z.number(),
      }).meta({ id: "AdminProductRow" }),
    ),
  )
  .handler(async ({ query, res }) => send(res, await listAdminProducts(query)))

createRoute("GET", "/api/admin/products/:id")
  .openapi({ operationId: "adminGetProduct", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .response(
    z.object({
      id: z.string(),
      name: z.string(),
      slug: z.string(),
      description: z.string(),
      categoryId: z.string().nullable(),
      status: ProductStatusSchema,
      featured: z.boolean(),
      material: z.string(),
      dimensions: z.string(),
      weightGrams: z.number(),
      madeToOrder: z.boolean(),
      images: z.array(ImageSchema),
      variants: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          sku: z.string(),
          price: z.number(),
          compareAtPrice: z.number().nullable(),
          stock: z.number(),
          mediaId: z.string().nullable(),
        }),
      ),
    }),
  )
  .errors([404])
  .handler(async ({ params, res }) =>
    send(res, await getAdminProduct(params.id)),
  )

createRoute("POST", "/api/admin/products")
  .openapi({ operationId: "adminCreateProduct", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .body(ProductBody)
  .response(IdSchema)
  .errors([409])
  .handler(async ({ body, res }) => send(res, await saveProduct(null, body)))

createRoute("PUT", "/api/admin/products/:id")
  .openapi({ operationId: "adminUpdateProduct", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .body(ProductBody)
  .response(IdSchema)
  .errors([404, 409])
  .handler(async ({ params, body, res }) =>
    send(res, await saveProduct(params.id, body)),
  )

createRoute("DELETE", "/api/admin/products/:id")
  .openapi({ operationId: "adminDeleteProduct", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .response(OkSchema)
  .errors([404])
  .handler(async ({ params, res }) =>
    sendOk(res, await deleteProduct(params.id)),
  )

const CategoryBody = z.object({
  name: RequiredText(100),
  slug: Slug,
  description: optionalText(500),
  position: Position,
})

createRoute("POST", "/api/admin/categories")
  .openapi({ operationId: "adminCreateCategory", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .body(CategoryBody)
  .response(IdSchema)
  .errors([409])
  .handler(async ({ body, res }) => send(res, await saveCategory(null, body)))

createRoute("PUT", "/api/admin/categories/:id")
  .openapi({ operationId: "adminUpdateCategory", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .body(CategoryBody)
  .response(IdSchema)
  .errors([404, 409])
  .handler(async ({ params, body, res }) =>
    send(res, await saveCategory(params.id, body)),
  )

createRoute("DELETE", "/api/admin/categories/:id")
  .openapi({ operationId: "adminDeleteCategory", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .response(OkSchema)
  .handler(async ({ params, res }) =>
    sendOk(res, await deleteCategory(params.id)),
  )

// --- Orders ----------------------------------------------------------------

createRoute("GET", "/api/admin/orders")
  .openapi({ operationId: "adminListOrders", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .query(PageQuery.extend({ status: OrderStatusSchema.optional() }))
  .response(paginated(OrderSummarySchema))
  .handler(async ({ query, res }) => send(res, await listAdminOrders(query)))

createRoute("GET", "/api/admin/orders/:number")
  .openapi({ operationId: "adminGetOrder", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .response(
    OrderBaseSchema.extend({
      events: z.array(OrderEventSchema.extend({ actor: z.string() })),
      nextStatuses: z.array(OrderStatusSchema),
    }).meta({ id: "AdminOrder" }),
  )
  .errors([404])
  .handler(async ({ params, res }) =>
    send(res, await getAdminOrder(params.number)),
  )

createRoute("POST", "/api/admin/orders/:number/status")
  .openapi({ operationId: "adminUpdateOrderStatus", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .body(
    z.object({
      status: OrderStatusSchema,
      note: optionalText(500),
      trackingNumber: optionalText(100).optional(),
    }),
  )
  .response(OkSchema)
  .errors([404, 409])
  .handler(async ({ ctx, params, body, res }) =>
    sendOk(res, await updateOrderStatus(params.number, currentUser(ctx), body)),
  )

// --- Vouchers and shipping -------------------------------------------------

/** From a datetime input; an empty value means no limit */
const OptionalDate = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value))
  .nullable()

const VoucherBody = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^[A-Z0-9_-]{3,40}$/,
        "Gunakan 3 sampai 40 huruf, angka, atau tanda hubung",
      ),
    type: z.enum(voucherType.enumValues),
    value: Rupiah,
    minSubtotal: Rupiah,
    maxDiscount: Rupiah.nullable(),
    usageLimit: z.number().int().min(1).max(1_000_000).nullable(),
    startsAt: OptionalDate,
    endsAt: OptionalDate,
    active: z.boolean(),
  })
  .refine(({ type, value }) => type !== "percent" || value <= 100, {
    path: ["value"],
    message: "Persentase tidak boleh lebih dari 100",
  })
  .refine(({ type, value }) => type === "free_shipping" || value > 0, {
    path: ["value"],
    message: "Isi nilai di atas 0",
  })

createRoute("GET", "/api/admin/vouchers")
  .openapi({ operationId: "adminListVouchers", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .response(
    z.array(
      z
        .object({
          id: z.string(),
          code: z.string(),
          type: z.enum(voucherType.enumValues),
          value: z.number(),
          minSubtotal: z.number(),
          maxDiscount: z.number().nullable(),
          usageLimit: z.number().nullable(),
          usedCount: z.number(),
          startsAt: DateTime.nullable(),
          endsAt: DateTime.nullable(),
          active: z.boolean(),
        })
        .meta({ id: "Voucher" }),
    ),
  )
  .handler(async ({ res }) => send(res, await listVouchers()))

createRoute("POST", "/api/admin/vouchers")
  .openapi({ operationId: "adminCreateVoucher", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .body(VoucherBody)
  .response(IdSchema)
  .errors([409])
  .handler(async ({ body, res }) => send(res, await saveVoucher(null, body)))

createRoute("PUT", "/api/admin/vouchers/:id")
  .openapi({ operationId: "adminUpdateVoucher", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .body(VoucherBody)
  .response(IdSchema)
  .errors([404, 409])
  .handler(async ({ params, body, res }) =>
    send(res, await saveVoucher(params.id, body)),
  )

createRoute("DELETE", "/api/admin/vouchers/:id")
  .openapi({ operationId: "adminDeleteVoucher", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .response(OkSchema)
  .handler(async ({ params, res }) =>
    sendOk(res, await deleteVoucher(params.id)),
  )

const ShippingMethodBody = z.object({
  name: RequiredText(100),
  description: optionalText(200),
  basePrice: Rupiah,
  pricePerKg: Rupiah,
  active: z.boolean(),
  position: Position,
})

createRoute("GET", "/api/admin/shipping-methods")
  .openapi({ operationId: "adminListShippingMethods", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .response(z.array(ShippingMethodBody.extend({ id: z.string() })))
  .handler(async ({ res }) => send(res, await listShippingMethods()))

createRoute("POST", "/api/admin/shipping-methods")
  .openapi({ operationId: "adminCreateShippingMethod", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .body(ShippingMethodBody)
  .response(IdSchema)
  .handler(async ({ body, res }) =>
    send(res, await saveShippingMethod(null, body)),
  )

createRoute("PUT", "/api/admin/shipping-methods/:id")
  .openapi({ operationId: "adminUpdateShippingMethod", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .body(ShippingMethodBody)
  .response(IdSchema)
  .errors([404])
  .handler(async ({ params, body, res }) =>
    send(res, await saveShippingMethod(params.id, body)),
  )

createRoute("DELETE", "/api/admin/shipping-methods/:id")
  .openapi({ operationId: "adminDeleteShippingMethod", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .response(OkSchema)
  .handler(async ({ params, res }) =>
    sendOk(res, await deleteShippingMethod(params.id)),
  )

// --- Media -----------------------------------------------------------------

const MediaSchema = z
  .object({
    id: z.string(),
    filename: z.string(),
    focusX: z.number(),
    focusY: z.number(),
    createdAt: DateTime,
    image: ImageSchema,
  })
  .meta({ id: "Media" })

type MediaRow = Parameters<typeof toImage>[0]

function toMedia(row: MediaRow): z.infer<typeof MediaSchema> {
  const { id, filename, focusX, focusY, createdAt } = row
  return { id, filename, focusX, focusY, createdAt, image: toImage(row) }
}

createRoute("GET", "/api/admin/media")
  .openapi({ operationId: "adminListMedia", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .query(PageQuery)
  .response(paginated(MediaSchema))
  .handler(async ({ query, res }) => {
    const result = await listMedia(query)
    return send(
      res,
      result.map(({ items, total }) => ({
        items: items.map(toMedia),
        total,
        page: query.page,
        pageSize: query.pageSize,
      })),
    )
  })

createRoute("POST", "/api/admin/media")
  .openapi({
    operationId: "adminUploadMedia",
    summary: "Upload an image (multipart, field `file`)",
    tags: ["Admin"],
  })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .response(MediaSchema)
  .handler(async ({ req, res }) => {
    const file = (await req.formData()).get("file")
    if (!(file instanceof File)) return res.badRequest("Pilih gambar")
    return send(res, (await uploadMedia(file)).map(toMedia))
  })

const Percent = z.number().int().min(0).max(100)

createRoute("PUT", "/api/admin/media/:id")
  .openapi({ operationId: "adminUpdateMedia", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .body(z.object({ alt: optionalText(300), focusX: Percent, focusY: Percent }))
  .response(MediaSchema)
  .errors([404])
  .handler(async ({ params, body, res }) =>
    send(res, (await updateMedia(params.id, body)).map(toMedia)),
  )

createRoute("DELETE", "/api/admin/media/:id")
  .openapi({ operationId: "adminDeleteMedia", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .response(OkSchema)
  .errors([404])
  .handler(async ({ params, res }) => sendOk(res, await deleteMedia(params.id)))

// --- Content ---------------------------------------------------------------

createRoute("PUT", "/api/admin/slides")
  .openapi({
    operationId: "adminReplaceSlides",
    summary: "Set the home page banner photos, in order",
    tags: ["Admin"],
  })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .body(z.object({ mediaIds: z.array(z.uuid()).max(20) }))
  .response(OkSchema)
  .handler(async ({ body, res }) =>
    sendOk(res, await replaceSlides(body.mediaIds)),
  )

createRoute("PUT", "/api/admin/gallery")
  .openapi({
    operationId: "adminReplaceGallery",
    summary: "Set the gallery photos, in order",
    tags: ["Admin"],
  })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .body(
    z.object({
      items: z
        .array(z.object({ mediaId: z.uuid(), caption: optionalText(200) }))
        .max(500),
    }),
  )
  .response(OkSchema)
  .handler(async ({ body, res }) =>
    sendOk(res, await replaceGallery(body.items)),
  )

const PageBody = z.object({
  slug: Slug,
  title: RequiredText(200),
  summary: optionalText(300),
  body: optionalText(100_000),
  published: z.boolean(),
  position: Position,
})

createRoute("GET", "/api/admin/pages")
  .openapi({ operationId: "adminListPages", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .response(z.array(PageSchema))
  .handler(async ({ res }) => send(res, await listPages()))

createRoute("POST", "/api/admin/pages")
  .openapi({ operationId: "adminCreatePage", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .body(PageBody)
  .response(IdSchema)
  .errors([409])
  .handler(async ({ body, res }) => send(res, await savePage(null, body)))

createRoute("PUT", "/api/admin/pages/:id")
  .openapi({ operationId: "adminUpdatePage", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .body(PageBody)
  .response(IdSchema)
  .errors([404, 409])
  .handler(async ({ params, body, res }) =>
    send(res, await savePage(params.id, body)),
  )

createRoute("DELETE", "/api/admin/pages/:id")
  .openapi({ operationId: "adminDeletePage", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .response(OkSchema)
  .handler(async ({ params, res }) => sendOk(res, await deletePage(params.id)))

createRoute("GET", "/api/admin/messages")
  .openapi({ operationId: "adminListMessages", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .query(PageQuery)
  .response(
    paginated(
      z
        .object({
          id: z.string(),
          name: z.string(),
          email: z.string(),
          body: z.string(),
          read: z.boolean(),
          createdAt: DateTime,
        })
        .meta({ id: "Message" }),
    ),
  )
  .handler(async ({ query, res }) => send(res, await listMessages(query)))

createRoute("PUT", "/api/admin/messages/:id")
  .openapi({ operationId: "adminMarkMessage", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .body(z.object({ read: z.boolean() }))
  .response(OkSchema)
  .handler(async ({ params, body, res }) =>
    sendOk(res, await markMessage(params.id, body.read)),
  )

createRoute("DELETE", "/api/admin/messages/:id")
  .openapi({ operationId: "adminDeleteMessage", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff(), validId())
  .response(OkSchema)
  .handler(async ({ params, res }) =>
    sendOk(res, await deleteMessage(params.id)),
  )

// --- Admins only: users and settings ----------------------------------------

const RoleSchema = z.enum(userRole.enumValues)

createRoute("GET", "/api/admin/users")
  .openapi({ operationId: "adminListUsers", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireAdmin())
  .query(PageQuery.extend({ role: RoleSchema.optional() }))
  .response(
    paginated(
      z
        .object({
          id: z.string(),
          name: z.string(),
          email: z.string(),
          phone: z.string(),
          role: RoleSchema,
          disabled: z.boolean(),
          createdAt: DateTime,
          orderCount: z.number(),
          totalSpent: z.number(),
        })
        .meta({ id: "AdminUser" }),
    ),
  )
  .handler(async ({ query, res }) => send(res, await listUsers(query)))

createRoute("PUT", "/api/admin/users/:id")
  .openapi({ operationId: "adminUpdateUser", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireAdmin(), validId())
  .body(z.object({ role: RoleSchema, disabled: z.boolean() }))
  .response(OkSchema)
  .errors([404, 409])
  .handler(async ({ ctx, params, body, res }) =>
    sendOk(res, await updateUserAccess(currentUser(ctx).id, params.id, body)),
  )

const SettingsSchema = z.object({
  storeName: RequiredText(100),
  heroTitle: optionalText(120),
  heroText: optionalText(300),
  metaDescription: optionalText(300),
  email: z.email().or(z.literal("")),
  whatsapp: Phone.overwrite((phone) => phone.replace(/\D/g, "")).or(
    z.literal(""),
  ),
  instagram: z
    .string()
    .trim()
    .regex(/^@?[\w.]{0,30}$/, "Isi nama akunnya saja")
    .overwrite((name) => name.replace(/^@/, "")),
  address: optionalText(500),
  lowStockThreshold: z.number().int().min(0).max(1000),
})

createRoute("GET", "/api/admin/settings")
  .openapi({ operationId: "adminGetSettings", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireAdmin())
  .response(
    z.object({
      settings: SettingsSchema,
      bankAccounts: z.array(BankAccountSchema),
    }),
  )
  .handler(async ({ res }) => send(res, await getAdminSettings()))

createRoute("PUT", "/api/admin/settings")
  .openapi({ operationId: "adminSaveSettings", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireAdmin())
  .body(
    z.object({
      settings: SettingsSchema,
      bankAccounts: z
        .array(
          z.object({
            bank: RequiredText(50),
            number: RequiredText(50),
            holder: RequiredText(100),
          }),
        )
        .max(10),
    }),
  )
  .response(OkSchema)
  .handler(async ({ body, res }) =>
    sendOk(res, await saveSettings(body.settings, body.bankAccounts)),
  )
