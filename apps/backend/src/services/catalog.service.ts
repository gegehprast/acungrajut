import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gt,
  ilike,
  inArray,
  ne,
  notInArray,
  or,
  type SQL,
  sql,
} from "drizzle-orm"
import { attempt } from "@/core/attempt"
import { invalidateCache } from "@/core/cache"
import { NotFoundError } from "@/core/errors"
import { likePattern } from "@/core/http"
import { db } from "@/db/client"
import {
  categories,
  media,
  type Product,
  productImages,
  products,
  productVariants,
} from "@/db/schemas"
import { type Image, toImage } from "./media.service"

export interface ProductCard {
  id: string
  slug: string
  name: string
  /** Lowest variant price */
  price: number
  maxPrice: number
  compareAtPrice: number | null
  /** At least one is finished and can be sent right away */
  inStock: boolean
  madeToOrder: boolean
  /** The first few, to flip through in lists */
  images: Image[]
}

export type ProductSort = "newest" | "price_asc" | "price_desc" | "name"

/** Price range and total stock per product, from its variants */
const offers = db
  .select({
    productId: productVariants.productId,
    price: sql<number>`min(${productVariants.price})::int`.as("price"),
    maxPrice: sql<number>`max(${productVariants.price})::int`.as("max_price"),
    // Former price of the cheapest variant, matching the price that is shown
    compareAtPrice: sql<
      number | null
    >`(array_agg(${productVariants.compareAtPrice} order by ${productVariants.price}))[1]`.as(
      "compare_at_price",
    ),
    stock: sql<number>`sum(${productVariants.stock})::int`.as("stock"),
  })
  .from(productVariants)
  .groupBy(productVariants.productId)
  .as("offers")

async function imagesOf(productIds: string[]): Promise<Map<string, Image[]>> {
  const result = new Map<string, Image[]>()
  if (productIds.length === 0) return result
  const rows = await db
    .select({ productId: productImages.productId, media })
    .from(productImages)
    .innerJoin(media, eq(media.id, productImages.mediaId))
    .where(inArray(productImages.productId, productIds))
    .orderBy(asc(productImages.position))
  for (const row of rows) {
    const list = result.get(row.productId) ?? []
    list.push(toImage(row.media))
    result.set(row.productId, list)
  }
  return result
}

async function findCards(options: {
  where?: SQL
  orderBy?: SQL[]
  limit: number
  offset?: number
}) {
  const rows = await db
    .select({
      product: products,
      price: offers.price,
      maxPrice: offers.maxPrice,
      compareAtPrice: offers.compareAtPrice,
      stock: offers.stock,
    })
    .from(products)
    .innerJoin(offers, eq(offers.productId, products.id))
    .where(options.where)
    .orderBy(...(options.orderBy ?? [desc(products.createdAt)]), products.id)
    .limit(options.limit)
    .offset(options.offset ?? 0)
  const images = await imagesOf(rows.map((row) => row.product.id))

  return rows.map(({ product, stock, ...offer }) => ({
    product,
    stock,
    card: {
      id: product.id,
      slug: product.slug,
      name: product.name,
      ...offer,
      inStock: stock > 0,
      madeToOrder: product.madeToOrder,
      images: images.get(product.id)?.slice(0, 5) ?? [],
    } satisfies ProductCard,
  }))
}

async function countProducts(where?: SQL): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(products)
    .innerJoin(offers, eq(offers.productId, products.id))
    .where(where)
  return row?.total ?? 0
}

export async function getFeaturedProducts(): Promise<ProductCard[]> {
  const rows = await findCards({
    where: and(eq(products.status, "active"), eq(products.featured, true)),
    limit: 12,
  })
  return rows.map((row) => row.card)
}

const sortColumns: Record<ProductSort, SQL[]> = {
  newest: [desc(products.createdAt)],
  price_asc: [asc(offers.price)],
  price_desc: [desc(offers.price)],
  name: [asc(products.name)],
}

export const listProducts = (query: {
  page: number
  pageSize: number
  search?: string
  category?: string
  inStock?: boolean
  sort: ProductSort
}) =>
  attempt("listProducts", async () => {
    const conditions: Array<SQL | undefined> = [eq(products.status, "active")]
    if (query.search) {
      const pattern = likePattern(query.search)
      conditions.push(
        or(
          ilike(products.name, pattern),
          ilike(products.description, pattern),
          ilike(products.material, pattern),
        ),
      )
    }
    if (query.category) {
      conditions.push(
        exists(
          db
            .select({ id: categories.id })
            .from(categories)
            .where(
              and(
                eq(categories.id, products.categoryId),
                eq(categories.slug, query.category),
              ),
            ),
        ),
      )
    }
    if (query.inStock) conditions.push(gt(offers.stock, 0))

    const where = and(...conditions)
    const [rows, total] = await Promise.all([
      findCards({
        where,
        orderBy: sortColumns[query.sort],
        limit: query.pageSize,
        offset: (query.page - 1) * query.pageSize,
      }),
      countProducts(where),
    ])
    return {
      items: rows.map((row) => row.card),
      total,
      page: query.page,
      pageSize: query.pageSize,
    }
  })

export const getProductBySlug = (slug: string) =>
  attempt("getProductBySlug", async () => {
    const [row] = await db
      .select({ product: products, category: categories })
      .from(products)
      .leftJoin(categories, eq(categories.id, products.categoryId))
      .where(and(eq(products.slug, slug), eq(products.status, "active")))
    if (!row) throw new NotFoundError("Produk tidak ditemukan")
    const { product, category } = row

    const [variants, images, related] = await Promise.all([
      db
        .select()
        .from(productVariants)
        .where(eq(productVariants.productId, product.id))
        .orderBy(asc(productVariants.position)),
      imagesOf([product.id]),
      findCards({
        where: and(
          eq(products.status, "active"),
          ne(products.id, product.id),
          or(products.madeToOrder, gt(offers.stock, 0)),
        ),
        // Same category first, then the newest of the rest
        orderBy: [
          sql`(${products.categoryId} is not distinct from ${product.categoryId}) desc`,
          desc(products.createdAt),
        ],
        limit: 4,
      }),
    ])

    return {
      id: product.id,
      slug: product.slug,
      name: product.name,
      description: product.description,
      material: product.material,
      dimensions: product.dimensions,
      weightGrams: product.weightGrams,
      madeToOrder: product.madeToOrder,
      category: category && { name: category.name, slug: category.slug },
      images: images.get(product.id) ?? [],
      variants: variants.map((variant) => ({
        id: variant.id,
        name: variant.name,
        price: variant.price,
        compareAtPrice: variant.compareAtPrice,
        stock: variant.stock,
        imageId: variant.mediaId,
      })),
      related: related.map((item) => item.card),
    }
  })

// --- Admin -----------------------------------------------------------------

export const listAdminProducts = (query: {
  page: number
  pageSize: number
  search?: string
  status?: Product["status"]
}) =>
  attempt("listAdminProducts", async () => {
    const where = and(
      query.status ? eq(products.status, query.status) : undefined,
      query.search
        ? or(
            ilike(products.name, likePattern(query.search)),
            exists(
              db
                .select({ id: productVariants.id })
                .from(productVariants)
                .where(
                  and(
                    eq(productVariants.productId, products.id),
                    ilike(productVariants.sku, likePattern(query.search)),
                  ),
                ),
            ),
          )
        : undefined,
    )
    const [rows, total] = await Promise.all([
      findCards({
        where,
        limit: query.pageSize,
        offset: (query.page - 1) * query.pageSize,
      }),
      countProducts(where),
    ])
    return {
      items: rows.map(({ product, card, stock }) => ({
        ...card,
        status: product.status,
        featured: product.featured,
        stock,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    }
  })

export const getAdminProduct = (id: string) =>
  attempt("getAdminProduct", async () => {
    const product = await db.query.products.findFirst({
      where: eq(products.id, id),
    })
    if (!product) throw new NotFoundError("Produk tidak ditemukan")
    const [variants, images] = await Promise.all([
      db
        .select()
        .from(productVariants)
        .where(eq(productVariants.productId, id))
        .orderBy(asc(productVariants.position)),
      imagesOf([id]),
    ])
    return { ...product, variants, images: images.get(id) ?? [] }
  })

export interface ProductInput {
  name: string
  slug: string
  description: string
  categoryId: string | null
  status: Product["status"]
  featured: boolean
  material: string
  dimensions: string
  weightGrams: number
  madeToOrder: boolean
  imageIds: string[]
  variants: Array<{
    id?: string
    name: string
    sku: string
    price: number
    compareAtPrice: number | null
    stock: number
    /** The stock the editor started from, see saveProduct */
    previousStock?: number
    mediaId: string | null
  }>
}

function generateSku(): string {
  const random = crypto.getRandomValues(new Uint8Array(4)).toHex()
  return `AR-${random.toUpperCase()}`
}

/** Create a product, or replace an existing one including its variants */
export const saveProduct = (id: string | null, input: ProductInput) =>
  attempt("saveProduct", async () => {
    const { imageIds, variants, ...values } = input
    const productId = await db.transaction(async (tx) => {
      const [product] = id
        ? await tx
            .update(products)
            .set({ ...values, updatedAt: new Date() })
            .where(eq(products.id, id))
            .returning()
        : await tx.insert(products).values(values).returning()
      if (!product) throw new NotFoundError("Produk tidak ditemukan")

      await tx
        .delete(productImages)
        .where(eq(productImages.productId, product.id))
      if (imageIds.length > 0) {
        await tx.insert(productImages).values(
          [...new Set(imageIds)].map((mediaId, position) => ({
            productId: product.id,
            mediaId,
            position,
          })),
        )
      }

      const keptIds = variants.flatMap((variant) => variant.id ?? [])
      await tx
        .delete(productVariants)
        .where(
          and(
            eq(productVariants.productId, product.id),
            keptIds.length > 0
              ? notInArray(productVariants.id, keptIds)
              : undefined,
          ),
        )
      for (const [position, variant] of variants.entries()) {
        const { id: variantId, previousStock, stock, ...rest } = variant
        const fields = { ...rest, sku: rest.sku || generateSku(), position }
        if (!variantId) {
          await tx
            .insert(productVariants)
            .values({ ...fields, stock, productId: product.id })
          continue
        }
        // Apply the difference rather than the number itself. Otherwise
        // anything sold while the editor was open would be put back in stock.
        const difference = stock - (previousStock ?? stock)
        const updated = await tx
          .update(productVariants)
          .set({
            ...fields,
            stock: sql`greatest(0, ${productVariants.stock} + ${difference}::int)`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(productVariants.id, variantId),
              eq(productVariants.productId, product.id),
            ),
          )
          .returning({ id: productVariants.id })
        if (updated.length === 0)
          throw new NotFoundError("Varian tidak ditemukan")
      }
      return product.id
    })
    await invalidateCache()
    return { id: productId }
  })

export const deleteProduct = (id: string) =>
  attempt("deleteProduct", async () => {
    const deleted = await db
      .delete(products)
      .where(eq(products.id, id))
      .returning({ id: products.id })
    if (deleted.length === 0) throw new NotFoundError("Produk tidak ditemukan")
    await invalidateCache()
  })

// --- Categories ------------------------------------------------------------

export function listCategories() {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      position: categories.position,
      productCount: sql<number>`count(${products.id})::int`,
    })
    .from(categories)
    .leftJoin(
      products,
      and(
        eq(products.categoryId, categories.id),
        eq(products.status, "active"),
      ),
    )
    .groupBy(categories.id)
    .orderBy(asc(categories.position), asc(categories.name))
}

export interface CategoryInput {
  name: string
  slug: string
  description: string
  position: number
}

export const saveCategory = (id: string | null, input: CategoryInput) =>
  attempt("saveCategory", async () => {
    const [row] = id
      ? await db
          .update(categories)
          .set({ ...input, updatedAt: new Date() })
          .where(eq(categories.id, id))
          .returning()
      : await db.insert(categories).values(input).returning()
    if (!row) throw new NotFoundError("Kategori tidak ditemukan")
    await invalidateCache()
    return { id: row.id }
  })

export const deleteCategory = (id: string) =>
  attempt("deleteCategory", async () => {
    await db.delete(categories).where(eq(categories.id, id))
    await invalidateCache()
  })
