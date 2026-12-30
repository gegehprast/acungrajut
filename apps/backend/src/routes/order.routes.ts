import { createRoute } from "@bunkit/server"
import { z } from "zod"
import { CART_COOKIE } from "@/config/constants"
import {
  DateTime,
  errorResponse,
  OkSchema,
  SESSION_AUTH,
  send,
  sendOk,
} from "@/core/http"
import { currentUser, requireUser } from "@/middlewares/auth.middleware"
import { rateLimit } from "@/middlewares/rate-limit.middleware"
import {
  findCartId,
  getCart,
  getOrCreateCart,
  MAX_QUANTITY,
  putCartItem,
  removeCartItem,
} from "@/services/cart.service"
import {
  cancelOwnOrder,
  confirmReceived,
  getOrder,
  getPaymentProofPath,
  listUserOrders,
  placeOrder,
  quoteCheckout,
  submitPaymentProof,
} from "@/services/order.service"
import { cookieOptions, getSessionUser } from "@/services/session.service"
import {
  BankAccountSchema,
  Email,
  ImageSchema,
  OrderBaseSchema,
  OrderEventSchema,
  OrderSummarySchema,
  Phone,
  RequiredText,
} from "./schemas"

const CART_TTL_SECONDS = 90 * 86400

const CartSchema = z
  .object({
    items: z.array(
      z.object({
        variantId: z.string(),
        productSlug: z.string(),
        productName: z.string(),
        variantName: z.string(),
        price: z.number(),
        quantity: z.number(),
        available: z.number(),
        image: ImageSchema.nullable(),
      }),
    ),
    count: z.number(),
    subtotal: z.number(),
    weightGrams: z.number(),
  })
  .meta({ id: "Cart" })

const Quantity = z.number().int().min(1).max(MAX_QUANTITY)

createRoute("GET", "/api/cart")
  .openapi({ operationId: "getCart", tags: ["Cart"] })
  .response(CartSchema)
  .handler(async ({ req, res }) => send(res, await getCart(req)))

createRoute("POST", "/api/cart/items")
  .openapi({ operationId: "addCartItem", tags: ["Cart"] })
  .middlewares(rateLimit("cart", 120, 60))
  .body(z.object({ variantId: z.uuid(), quantity: Quantity }))
  .response(CartSchema)
  .errors([404, 409, 429])
  .handler(async ({ req, body, res }) => {
    const cart = await getOrCreateCart(req)
    if (cart.isErr()) return errorResponse(cart.error)
    const { cartId, isGuest } = cart.value
    if (isGuest) {
      res.setCookie(CART_COOKIE, cartId, cookieOptions(CART_TTL_SECONDS))
    }
    return send(
      res,
      await putCartItem(cartId, body.variantId, body.quantity, "add"),
    )
  })

createRoute("PUT", "/api/cart/items/:id")
  .openapi({
    operationId: "setCartItem",
    summary: "Set the quantity of a variant in the cart",
    tags: ["Cart"],
  })
  .body(z.object({ quantity: Quantity }))
  .response(CartSchema)
  .errors([404, 409])
  .handler(async ({ req, params, body, res }) => {
    const cartId = await findCartId(req)
    if (!cartId || !z.uuid().safeParse(params.id).success) {
      return res.notFound("This item is not in your cart")
    }
    return send(res, await putCartItem(cartId, params.id, body.quantity, "set"))
  })

createRoute("DELETE", "/api/cart/items/:id")
  .openapi({ operationId: "removeCartItem", tags: ["Cart"] })
  .response(CartSchema)
  .errors([404])
  .handler(async ({ req, params, res }) => {
    if (!z.uuid().safeParse(params.id).success) {
      return res.notFound("This item is not in your cart")
    }
    return send(res, await removeCartItem(await findCartId(req), params.id))
  })

const VoucherCode = z.string().trim().toUpperCase().max(40)

createRoute("POST", "/api/checkout/quote")
  .openapi({
    operationId: "quoteCheckout",
    summary: "Shipping options and totals for the current cart",
    tags: ["Checkout"],
  })
  .middlewares(rateLimit("quote", 60, 60))
  .body(
    z.object({
      shippingMethodId: z.uuid().optional(),
      voucherCode: VoucherCode.optional(),
    }),
  )
  .response(
    z.object({
      cart: CartSchema,
      shippingOptions: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          description: z.string(),
          cost: z.number(),
        }),
      ),
      shippingMethodId: z.string().nullable(),
      voucherError: z.string().nullable(),
      subtotal: z.number(),
      shippingCost: z.number(),
      discount: z.number(),
      total: z.number(),
    }),
  )
  .errors([429])
  .handler(async ({ req, body, res }) =>
    send(res, await quoteCheckout(await findCartId(req), body)),
  )

createRoute("POST", "/api/checkout")
  .openapi({ operationId: "placeOrder", tags: ["Checkout"] })
  .middlewares(rateLimit("checkout", 20, 3600))
  .body(
    z.object({
      email: Email,
      recipient: RequiredText(100),
      phone: Phone,
      addressLine: RequiredText(300),
      city: RequiredText(100),
      province: RequiredText(100),
      postalCode: z
        .string()
        .trim()
        .regex(/^\d{5}$/, "Postal codes have 5 digits"),
      note: z.string().trim().max(500),
      shippingMethodId: z.uuid("Choose a shipping method"),
      voucherCode: VoucherCode.optional(),
      expectedTotal: z.number().int().min(0),
    }),
  )
  .response(z.object({ number: z.string(), accessKey: z.string() }))
  .errors([409, 429])
  .handler(async ({ req, body, res }) => {
    const [cartId, user] = await Promise.all([
      findCartId(req),
      getSessionUser(req),
    ])
    return send(res, await placeOrder(cartId, user, body))
  })

// --- Orders ----------------------------------------------------------------

const OrderKeyQuery = z.object({
  key: z.string().max(100).optional().meta({
    description: "Access key from the order link, for guests",
  }),
})

createRoute("GET", "/api/orders")
  .openapi({ operationId: "listMyOrders", tags: ["Orders"] })
  .security(SESSION_AUTH)
  .middlewares(requireUser())
  .response(z.array(OrderSummarySchema))
  .handler(async ({ ctx, res }) =>
    send(res, await listUserOrders(currentUser(ctx).id)),
  )

createRoute("GET", "/api/orders/:number")
  .openapi({ operationId: "getOrder", tags: ["Orders"] })
  .query(OrderKeyQuery)
  .response(
    OrderBaseSchema.extend({
      events: z.array(OrderEventSchema),
      bankAccounts: z.array(BankAccountSchema),
      createdAt: DateTime,
    }).meta({ id: "Order" }),
  )
  .errors([404])
  .handler(async ({ req, params, query, res }) =>
    send(
      res,
      await getOrder(params.number, await getSessionUser(req), query.key),
    ),
  )

createRoute("GET", "/api/orders/:number/payment-proof")
  .openapi({ operationId: "getPaymentProof", tags: ["Orders"] })
  .query(OrderKeyQuery)
  .errors([404])
  .handler(async ({ req, params, query, res }) => {
    const user = await getSessionUser(req)
    const result = await getPaymentProofPath(params.number, user, query.key)
    if (result.isErr()) return errorResponse(result.error)
    return res.header("Cache-Control", "private, no-store").file(result.value)
  })

createRoute("POST", "/api/orders/:number/payment-proof")
  .openapi({
    operationId: "submitPaymentProof",
    summary: "Upload a payment proof (multipart, field `file`)",
    tags: ["Orders"],
  })
  .middlewares(rateLimit("payment-proof", 20, 3600))
  .query(OrderKeyQuery)
  .response(OkSchema)
  .errors([404, 409, 429])
  .handler(async ({ req, params, query, res }) => {
    const file = (await req.formData()).get("file")
    if (!(file instanceof File)) return res.badRequest("Choose an image")
    const user = await getSessionUser(req)
    return sendOk(
      res,
      await submitPaymentProof(params.number, user, query.key, file),
    )
  })

createRoute("POST", "/api/orders/:number/cancel")
  .openapi({ operationId: "cancelOrder", tags: ["Orders"] })
  .query(OrderKeyQuery)
  .response(OkSchema)
  .errors([404, 409])
  .handler(async ({ req, params, query, res }) => {
    const user = await getSessionUser(req)
    return sendOk(res, await cancelOwnOrder(params.number, user, query.key))
  })

createRoute("POST", "/api/orders/:number/received")
  .openapi({ operationId: "confirmReceived", tags: ["Orders"] })
  .query(OrderKeyQuery)
  .response(OkSchema)
  .errors([404, 409])
  .handler(async ({ req, params, query, res }) => {
    const user = await getSessionUser(req)
    return sendOk(res, await confirmReceived(params.number, user, query.key))
  })
