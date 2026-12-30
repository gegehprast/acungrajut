import { createRoute } from "@bunkit/server"
import { z } from "zod"
import { OkSchema, PageQuery, paginated, send, sendOk } from "@/core/http"
import { rateLimit } from "@/middlewares/rate-limit.middleware"
import { getProductBySlug, listProducts } from "@/services/catalog.service"
import {
  getGallery,
  getHome,
  getPublishedPage,
  getStorefront,
  sendMessage,
} from "@/services/content.service"
import {
  Email,
  ImageSchema,
  PageSchema,
  ProductCardSchema,
  RequiredText,
} from "./schemas"

const CategorySchema = z
  .object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    description: z.string(),
    position: z.number(),
    productCount: z.number(),
  })
  .meta({ id: "Category" })

const StorefrontSchema = z.object({
  store: z.object({
    storeName: z.string(),
    heroTitle: z.string(),
    heroText: z.string(),
    metaDescription: z.string(),
    email: z.string(),
    whatsapp: z.string(),
    instagram: z.string(),
    address: z.string(),
  }),
  categories: z.array(CategorySchema),
  pages: z.array(z.object({ slug: z.string(), title: z.string() })),
})

createRoute("GET", "/api/storefront")
  .openapi({
    operationId: "getStorefront",
    summary: "Store details, categories and footer pages",
    tags: ["Store"],
  })
  .response(StorefrontSchema)
  .handler(async ({ res }) => send(res, await getStorefront()))

createRoute("GET", "/api/home")
  .openapi({ operationId: "getHome", tags: ["Store"] })
  .response(
    z.object({
      slides: z.array(ImageSchema),
      featured: z.array(ProductCardSchema),
    }),
  )
  .handler(async ({ res }) => send(res, await getHome()))

createRoute("GET", "/api/gallery")
  .openapi({ operationId: "getGallery", tags: ["Store"] })
  .response(
    z.array(
      z.object({ id: z.string(), caption: z.string(), image: ImageSchema }),
    ),
  )
  .handler(async ({ res }) => send(res, await getGallery()))

createRoute("GET", "/api/products")
  .openapi({ operationId: "listProducts", tags: ["Store"] })
  .query(
    PageQuery.extend({
      category: z.string().max(120).optional(),
      inStock: z.stringbool().optional(),
      sort: z
        .enum(["newest", "price_asc", "price_desc", "name"])
        .default("newest"),
    }),
  )
  .response(paginated(ProductCardSchema))
  .handler(async ({ query, res }) => send(res, await listProducts(query)))

createRoute("GET", "/api/products/:slug")
  .openapi({ operationId: "getProduct", tags: ["Store"] })
  .response(
    z
      .object({
        id: z.string(),
        slug: z.string(),
        name: z.string(),
        description: z.string(),
        material: z.string(),
        dimensions: z.string(),
        weightGrams: z.number(),
        madeToOrder: z.boolean(),
        category: z.object({ name: z.string(), slug: z.string() }).nullable(),
        images: z.array(ImageSchema),
        variants: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            price: z.number(),
            compareAtPrice: z.number().nullable(),
            stock: z.number(),
            imageId: z.string().nullable(),
          }),
        ),
        related: z.array(ProductCardSchema),
      })
      .meta({ id: "ProductDetail" }),
  )
  .errors([404])
  .handler(async ({ params, res }) =>
    send(res, await getProductBySlug(params.slug)),
  )

createRoute("GET", "/api/pages/:slug")
  .openapi({ operationId: "getPage", tags: ["Store"] })
  .response(PageSchema)
  .errors([404])
  .handler(async ({ params, res }) =>
    send(res, await getPublishedPage(params.slug)),
  )

createRoute("POST", "/api/contact")
  .openapi({ operationId: "sendMessage", tags: ["Store"] })
  .middlewares(rateLimit("contact", 5, 3600))
  .body(
    z.object({
      name: RequiredText(100),
      email: Email,
      body: RequiredText(5000),
    }),
  )
  .response(OkSchema)
  .errors([429])
  .handler(async ({ body, res }) => sendOk(res, await sendMessage(body)))
