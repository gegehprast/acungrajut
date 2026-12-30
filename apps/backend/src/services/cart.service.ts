import { and, asc, eq, isNull, sql } from "drizzle-orm"
import { CART_COOKIE } from "@/config/constants"
import { attempt } from "@/core/attempt"
import { ConflictError, NotFoundError } from "@/core/errors"
import { db, type Transaction } from "@/db/client"
import {
  cartItems,
  carts,
  media,
  productImages,
  products,
  productVariants,
} from "@/db/schemas"
import { type Image, toImage } from "./media.service"
import { getSessionUser, readCookie } from "./session.service"

export const MAX_QUANTITY = 99
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

/** The cart of the signed-in user, else the one in the visitor's cookie */
export async function findCartId(req: Request): Promise<string | null> {
  const user = await getSessionUser(req)
  const cookie = readCookie(req, CART_COOKIE)
  if (!user && !(cookie && UUID.test(cookie))) return null
  const cart = await db.query.carts.findFirst({
    where: user
      ? eq(carts.userId, user.id)
      : and(eq(carts.id, cookie ?? ""), isNull(carts.userId)),
  })
  return cart?.id ?? null
}

/** `isGuest` tells the route to set the cart cookie */
export const getOrCreateCart = (req: Request) =>
  attempt("getOrCreateCart", async () => {
    const user = await getSessionUser(req)
    const existing = await findCartId(req)
    if (existing) return { cartId: existing, isGuest: !user }
    const [created] = await db
      .insert(carts)
      .values({ userId: user?.id })
      // Two tabs adding their first item at the same time
      .onConflictDoUpdate({
        target: carts.userId,
        set: { updatedAt: new Date() },
      })
      .returning()
    if (!created) throw new Error("Insert returned no row")
    return { cartId: created.id, isGuest: !user }
  })

export function loadCartLines(
  cartId: string,
  tx: Transaction | typeof db = db,
) {
  return tx
    .select({
      variant: productVariants,
      product: products,
      quantity: cartItems.quantity,
      image: media,
    })
    .from(cartItems)
    .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .leftJoin(
      media,
      eq(
        media.id,
        sql`coalesce(${productVariants.mediaId}, (
          select ${productImages.mediaId} from ${productImages}
          where ${productImages.productId} = ${products.id}
          order by ${productImages.position} limit 1
        ))`,
      ),
    )
    .where(eq(cartItems.cartId, cartId))
    .orderBy(asc(cartItems.createdAt), asc(cartItems.variantId))
}

export interface CartView {
  items: Array<{
    variantId: string
    productSlug: string
    productName: string
    variantName: string
    price: number
    quantity: number
    /** How many can be bought right now; 0 when no longer sold */
    available: number
    /** How many of those are finished; more than this is made to order */
    readyStock: number
    image: Image | null
  }>
  count: number
  subtotal: number
  weightGrams: number
}

export async function getCartView(cartId: string | null): Promise<CartView> {
  const lines = cartId ? await loadCartLines(cartId) : []
  const items = lines.map(({ variant, product, quantity, image }) => ({
    variantId: variant.id,
    productSlug: product.slug,
    productName: product.name,
    variantName: variant.name,
    price: variant.price,
    quantity,
    available:
      product.status !== "active"
        ? 0
        : product.madeToOrder
          ? MAX_QUANTITY
          : variant.stock,
    readyStock: variant.stock,
    image: image && toImage(image),
  }))
  return {
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    weightGrams: lines.reduce(
      (sum, line) => sum + line.product.weightGrams * line.quantity,
      0,
    ),
  }
}

export const getCart = (req: Request) =>
  attempt("getCart", async () => getCartView(await findCartId(req)))

/** `add` adds to what is already in the cart, otherwise the amount is set */
export const putCartItem = (
  cartId: string,
  variantId: string,
  quantity: number,
  mode: "add" | "set",
) =>
  attempt("putCartItem", async () => {
    await db.transaction(async (tx) => {
      // Serializes changes to one cart, so parallel adds are all counted
      await tx.select().from(carts).where(eq(carts.id, cartId)).for("update")

      const [variant] = await tx
        .select({
          stock: productVariants.stock,
          madeToOrder: products.madeToOrder,
        })
        .from(productVariants)
        .innerJoin(products, eq(products.id, productVariants.productId))
        .where(
          and(eq(productVariants.id, variantId), eq(products.status, "active")),
        )
      if (!variant) throw new NotFoundError("Produk ini tidak dijual lagi")

      const [current] = await tx
        .select()
        .from(cartItems)
        .where(
          and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)),
        )
      const wanted =
        mode === "add" ? (current?.quantity ?? 0) + quantity : quantity
      const limit = variant.madeToOrder
        ? MAX_QUANTITY
        : Math.min(variant.stock, MAX_QUANTITY)
      if (wanted > limit) {
        throw new ConflictError(
          limit === 0
            ? "Maaf, produk ini sudah habis"
            : `Paling banyak ${limit} per pesanan`,
        )
      }

      await tx
        .insert(cartItems)
        .values({ cartId, variantId, quantity: wanted })
        .onConflictDoUpdate({
          target: [cartItems.cartId, cartItems.variantId],
          set: { quantity: wanted },
        })
      await tx
        .update(carts)
        .set({ updatedAt: new Date() })
        .where(eq(carts.id, cartId))
    })
    return getCartView(cartId)
  })

export const removeCartItem = (cartId: string | null, variantId: string) =>
  attempt("removeCartItem", async () => {
    if (cartId) {
      await db
        .delete(cartItems)
        .where(
          and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)),
        )
    }
    return getCartView(cartId)
  })

/** After signing in: move what the visitor had collected into their account */
export const mergeGuestCart = (req: Request, userId: string) =>
  attempt("mergeGuestCart", async () => {
    const guestCartId = readCookie(req, CART_COOKIE)
    if (!guestCartId || !UUID.test(guestCartId)) return
    await db.transaction(async (tx) => {
      const [guestCart] = await tx
        .select()
        .from(carts)
        .where(and(eq(carts.id, guestCartId), isNull(carts.userId)))
        .for("update")
      if (!guestCart) return

      const [userCart] = await tx
        .insert(carts)
        .values({ userId })
        .onConflictDoUpdate({
          target: carts.userId,
          set: { updatedAt: new Date() },
        })
        .returning()
      if (!userCart) throw new Error("Insert returned no row")

      const items = await tx
        .select()
        .from(cartItems)
        .where(eq(cartItems.cartId, guestCart.id))
      for (const { variantId, quantity } of items) {
        await tx
          .insert(cartItems)
          .values({ cartId: userCart.id, variantId, quantity })
          .onConflictDoUpdate({
            target: [cartItems.cartId, cartItems.variantId],
            set: {
              quantity: sql`least(${cartItems.quantity} + ${quantity}::int, ${MAX_QUANTITY}::int)`,
            },
          })
      }
      await tx.delete(carts).where(eq(carts.id, guestCart.id))
    })
  })
