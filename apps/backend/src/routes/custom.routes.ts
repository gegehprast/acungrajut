import { createRoute } from "@bunkit/server"
import { z } from "zod"
import {
  DateTime,
  errorResponse,
  OkSchema,
  PageQuery,
  paginated,
  SESSION_AUTH,
  send,
  sendOk,
} from "@/core/http"
import { customRequestStatus } from "@/db/schemas"
import {
  currentUser,
  requireStaff,
  requireUser,
} from "@/middlewares/auth.middleware"
import { rateLimit } from "@/middlewares/rate-limit.middleware"
import {
  addRequestPhoto,
  cancelCustomRequest,
  createCustomRequest,
  declineCustomRequest,
  getAdminCustomRequest,
  getCustomRequest,
  getRequestPhotoPath,
  listCustomRequests,
  listUserRequests,
  orderCustomRequest,
  quoteCustomRequest,
} from "@/services/custom.service"
import { getSessionUser } from "@/services/session.service"
import {
  CheckoutBodySchema,
  ImageSchema,
  Phone,
  RequiredText,
  Rupiah,
  ShippingOptionSchema,
} from "./schemas"

const StatusSchema = z
  .enum(customRequestStatus.enumValues)
  .meta({ id: "CustomRequestStatus" })

const KeyQuery = z.object({
  key: z.string().max(100).optional().meta({
    description: "Access key from the request link, for guests",
  }),
})

const NumberAndKey = z.object({ number: z.string(), accessKey: z.string() })

const SummarySchema = z
  .object({
    id: z.string(),
    number: z.string(),
    status: StatusSchema,
    name: z.string(),
    phone: z.string(),
    description: z.string(),
    quantity: z.number(),
    total: z
      .number()
      .nullable()
      .meta({ description: "Of the offer, without shipping" }),
    createdAt: DateTime,
  })
  .meta({ id: "CustomRequestSummary" })

const QuoteItemSchema = z
  .object({
    title: RequiredText(200),
    quantity: z.number().int().min(1, "Minimal 1").max(1000),
    price: Rupiah.min(1, "Isi harganya"),
    weightGrams: z.number().int().min(0).max(1_000_000),
  })
  .meta({ id: "QuoteItem" })

const RequestSchema = z.object({
  number: z.string(),
  status: StatusSchema,
  name: z.string(),
  phone: z.string(),
  description: z.string(),
  quantity: z.number(),
  quote: z.array(QuoteItemSchema),
  shopNote: z.string(),
  createdAt: DateTime,
  photoIds: z.array(z.string()),
  product: z
    .object({
      name: z.string(),
      slug: z.string(),
      image: ImageSchema.nullable(),
    })
    .nullable(),
  order: NumberAndKey.nullable(),
  shippingOptions: z.array(ShippingOptionSchema),
})

createRoute("POST", "/api/custom-requests")
  .openapi({ operationId: "createCustomRequest", tags: ["Custom"] })
  .middlewares(rateLimit("custom-request", 10, 3600))
  .body(
    z.object({
      name: RequiredText(100),
      phone: Phone,
      description: RequiredText(5000),
      quantity: z.number().int().min(1, "Minimal 1").max(1000),
      productSlug: z.string().max(120).optional(),
    }),
  )
  .response(NumberAndKey)
  .errors([429])
  .handler(async ({ req, body, res }) =>
    send(res, await createCustomRequest(await getSessionUser(req), body)),
  )

createRoute("GET", "/api/custom-requests")
  .openapi({ operationId: "listMyCustomRequests", tags: ["Custom"] })
  .security(SESSION_AUTH)
  .middlewares(requireUser())
  .response(z.array(SummarySchema))
  .handler(async ({ ctx, res }) =>
    send(res, await listUserRequests(currentUser(ctx).id)),
  )

createRoute("GET", "/api/custom-requests/:number")
  .openapi({ operationId: "getCustomRequest", tags: ["Custom"] })
  .query(KeyQuery)
  .response(RequestSchema.meta({ id: "CustomRequest" }))
  .errors([404])
  .handler(async ({ req, params, query, res }) => {
    const user = await getSessionUser(req)
    return send(res, await getCustomRequest(params.number, user, query.key))
  })

createRoute("POST", "/api/custom-requests/:number/photos")
  .openapi({
    operationId: "addCustomRequestPhoto",
    summary: "Upload an example photo (multipart, field `file`)",
    tags: ["Custom"],
  })
  .middlewares(rateLimit("custom-photo", 60, 3600))
  .query(KeyQuery)
  .response(OkSchema)
  .errors([404, 409, 429])
  .handler(async ({ req, params, query, res }) => {
    const file = (await req.formData()).get("file")
    if (!(file instanceof File)) return res.badRequest("Pilih gambar")
    const user = await getSessionUser(req)
    return sendOk(
      res,
      await addRequestPhoto(params.number, user, query.key, file),
    )
  })

createRoute("GET", "/api/custom-requests/:number/photos/:id")
  .openapi({ operationId: "getCustomRequestPhoto", tags: ["Custom"] })
  .query(KeyQuery)
  .errors([404])
  .handler(async ({ req, params, query, res }) => {
    if (!z.uuid().safeParse(params.id).success) {
      return res.notFound("Foto tidak ditemukan")
    }
    const user = await getSessionUser(req)
    const result = await getRequestPhotoPath(
      params.number,
      params.id,
      user,
      query.key,
    )
    if (result.isErr()) return errorResponse(result.error)
    return res.header("Cache-Control", "private, no-store").file(result.value)
  })

createRoute("POST", "/api/custom-requests/:number/cancel")
  .openapi({ operationId: "cancelCustomRequest", tags: ["Custom"] })
  .query(KeyQuery)
  .response(OkSchema)
  .errors([404, 409])
  .handler(async ({ req, params, query, res }) => {
    const user = await getSessionUser(req)
    return sendOk(
      res,
      await cancelCustomRequest(params.number, user, query.key),
    )
  })

createRoute("POST", "/api/custom-requests/:number/order")
  .openapi({
    operationId: "orderCustomRequest",
    summary: "Accept the quote and place the order",
    tags: ["Custom"],
  })
  .middlewares(rateLimit("checkout", 20, 3600))
  .query(KeyQuery)
  .body(CheckoutBodySchema)
  .response(NumberAndKey)
  .errors([404, 409, 429])
  .handler(async ({ req, params, query, body, res }) => {
    const user = await getSessionUser(req)
    return send(
      res,
      await orderCustomRequest(params.number, user, query.key, body),
    )
  })

// --- Admin -----------------------------------------------------------------

createRoute("GET", "/api/admin/custom-requests")
  .openapi({ operationId: "adminListCustomRequests", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .query(PageQuery.extend({ status: StatusSchema.optional() }))
  .response(paginated(SummarySchema))
  .handler(async ({ query, res }) => send(res, await listCustomRequests(query)))

createRoute("GET", "/api/admin/custom-requests/:number")
  .openapi({ operationId: "adminGetCustomRequest", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .response(
    RequestSchema.extend({
      customerMessage: z.string().meta({
        description: "Text to send to the customer on WhatsApp",
      }),
    }).meta({ id: "AdminCustomRequest" }),
  )
  .errors([404])
  .handler(async ({ ctx, params, res }) =>
    send(res, await getAdminCustomRequest(params.number, currentUser(ctx))),
  )

createRoute("POST", "/api/admin/custom-requests/:number/quote")
  .openapi({
    operationId: "adminQuoteCustomRequest",
    summary: "Offer a price, with one line per variation",
    tags: ["Admin"],
  })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .body(
    z.object({
      items: z.array(QuoteItemSchema).min(1).max(20),
      shopNote: z.string().trim().max(2000),
    }),
  )
  .response(OkSchema)
  .errors([404, 409])
  .handler(async ({ ctx, params, body, res }) =>
    sendOk(
      res,
      await quoteCustomRequest(params.number, currentUser(ctx), body),
    ),
  )

createRoute("POST", "/api/admin/custom-requests/:number/decline")
  .openapi({ operationId: "adminDeclineCustomRequest", tags: ["Admin"] })
  .security(SESSION_AUTH)
  .middlewares(requireStaff())
  .body(z.object({ shopNote: z.string().trim().max(2000) }))
  .response(OkSchema)
  .errors([404, 409])
  .handler(async ({ ctx, params, body, res }) =>
    sendOk(
      res,
      await declineCustomRequest(
        params.number,
        currentUser(ctx),
        body.shopNote,
      ),
    ),
  )
