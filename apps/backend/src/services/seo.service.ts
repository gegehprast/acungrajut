import { and, eq } from "drizzle-orm"
import { config } from "@/config"
import { db } from "@/db/client"
import { categories, pages, products } from "@/db/schemas"
import { getProductBySlug } from "./catalog.service"
import { getPublishedPage, getStoreSettings } from "./content.service"

/**
 * The storefront is a single-page app, but search engines and link previews
 * (WhatsApp, Instagram) only read the initial HTML. nginx sends page requests
 * here, and we fill in the right <title>, description and preview image.
 */

interface PageMeta {
  title: string
  description: string
  image?: string
  type?: "website" | "product"
  jsonLd?: object
  status?: number
}

/** Reduce Markdown to a plain, single-line summary */
function summarize(markdown: string, max = 160): string {
  const text = markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/[#*_`>]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`
}

async function metaFor(
  pathname: string,
  store: { storeName: string; metaDescription: string },
): Promise<PageMeta> {
  const [section, slug] = pathname.split("/")

  if (section === "products" && slug) {
    const result = await getProductBySlug(slug)
    if (result.isErr()) {
      return {
        title: "Tidak ditemukan",
        description: "",
        status: result.error.statusCode,
      }
    }
    const product = result.value
    const image = product.images[0] && config.APP_URL + product.images[0].src
    const description = summarize(product.description)
    const prices = product.variants.map((variant) => variant.price)
    return {
      title: product.name,
      description,
      image,
      type: "product",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        description,
        image: product.images.map(({ src }) => config.APP_URL + src),
        brand: { "@type": "Brand", name: store.storeName },
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "IDR",
          lowPrice: Math.min(...prices),
          highPrice: Math.max(...prices),
          offerCount: prices.length,
          availability: product.variants.some(({ stock }) => stock > 0)
            ? "https://schema.org/InStock"
            : product.madeToOrder
              ? "https://schema.org/MadeToOrder"
              : "https://schema.org/OutOfStock",
        },
      },
    }
  }

  if (section === "pages" && slug) {
    const result = await getPublishedPage(slug)
    if (result.isErr()) {
      return {
        title: "Tidak ditemukan",
        description: "",
        status: result.error.statusCode,
      }
    }
    const { title, summary, body } = result.value
    return { title, description: summary || summarize(body) }
  }

  const titles: Record<string, string> = {
    collection: "Koleksi",
    custom: "Pesan Custom",
    gallery: "Galeri",
    contact: "Kontak",
  }
  const title = titles[section ?? ""]
  return { title: title ?? "", description: store.metaDescription }
}

export async function renderShell(
  pathname: string,
): Promise<{ html: string; status: number }> {
  const [response, store] = await Promise.all([
    fetch(`${config.FRONTEND_INTERNAL_URL}/index.html`, {
      signal: AbortSignal.timeout(3000),
    }),
    getStoreSettings(),
  ])
  if (!response.ok) throw new Error(`index.html returned ${response.status}`)

  const meta = await metaFor(pathname, store)
  const title = meta.title
    ? `${meta.title} · ${store.storeName}`
    : store.storeName
  const url = `${config.APP_URL}/${pathname}`
  const tags = [
    `<meta name="description" content="${Bun.escapeHTML(meta.description)}">`,
    `<link rel="canonical" href="${Bun.escapeHTML(url)}">`,
    `<meta property="og:site_name" content="${Bun.escapeHTML(store.storeName)}">`,
    `<meta property="og:title" content="${Bun.escapeHTML(meta.title || store.storeName)}">`,
    `<meta property="og:description" content="${Bun.escapeHTML(meta.description)}">`,
    `<meta property="og:type" content="${meta.type ?? "website"}">`,
    `<meta property="og:url" content="${Bun.escapeHTML(url)}">`,
  ]
  if (meta.image) {
    tags.push(
      `<meta property="og:image" content="${Bun.escapeHTML(meta.image)}">`,
      `<meta name="twitter:card" content="summary_large_image">`,
    )
  }
  if (meta.jsonLd) {
    // "<" is the only character that could end the script element
    const json = JSON.stringify(meta.jsonLd).replaceAll("<", "\\u003c")
    tags.push(`<script type="application/ld+json">${json}</script>`)
  }

  // Replacer functions, because "$&" in a product name would be special
  const html = (await response.text())
    .replace(
      /<title>.*?<\/title>/s,
      () => `<title>${Bun.escapeHTML(title)}</title>`,
    )
    .replace("</head>", () => `${tags.join("\n")}\n</head>`)
  return { html, status: meta.status ?? 200 }
}

export async function buildSitemap(): Promise<string> {
  const [productRows, pageRows, categoryRows] = await Promise.all([
    db
      .select({ slug: products.slug, updatedAt: products.updatedAt })
      .from(products)
      .where(and(eq(products.status, "active"))),
    db
      .select({ slug: pages.slug, updatedAt: pages.updatedAt })
      .from(pages)
      .where(eq(pages.published, true)),
    db.select({ slug: categories.slug }).from(categories),
  ])
  const entry = (pathname: string, updatedAt?: Date) =>
    `<url><loc>${Bun.escapeHTML(config.APP_URL + pathname)}</loc>${
      updatedAt ? `<lastmod>${updatedAt.toISOString()}</lastmod>` : ""
    }</url>`

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...["/", "/collection", "/custom", "/gallery", "/contact"].map((page) =>
      entry(page),
    ),
    ...categoryRows.map(({ slug }) => entry(`/collection?category=${slug}`)),
    ...productRows.map((row) => entry(`/products/${row.slug}`, row.updatedAt)),
    ...pageRows.map((row) => entry(`/pages/${row.slug}`, row.updatedAt)),
    "</urlset>",
  ].join("\n")
}

export function buildRobots(): string {
  return `User-agent: *
Disallow: /admin
Disallow: /api
Disallow: /account
Disallow: /cart
Disallow: /checkout
Disallow: /orders
Disallow: /custom/

Sitemap: ${config.APP_URL}/sitemap.xml
`
}
