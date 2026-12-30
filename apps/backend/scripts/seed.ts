/**
 * First-run setup, safe to run on every deploy:
 *
 * - creates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD, unless there
 *   is an admin already
 * - with SEED_DEMO=true, loads the example catalog and content, once
 */
import path from "node:path"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { config } from "@/config"
import { invalidateCache } from "@/core/cache"
import { logger } from "@/core/logger"
import { redis } from "@/core/redis"
import { closeDatabase, db } from "@/db/client"
import {
  bankAccounts,
  categories,
  galleryItems,
  pages,
  productImages,
  products,
  productVariants,
  shippingMethods,
  slides,
  storeSettings,
  users,
  vouchers,
} from "@/db/schemas"
import { getStoreSettings } from "@/services/content.service"
import { storeImage } from "@/services/media.service"
import { demoCategories, demoPages, demoProducts } from "../seed/catalog"

async function createAdmin() {
  const admin = await db.query.users.findFirst({
    where: eq(users.role, "admin"),
  })
  if (admin) return
  if (!config.ADMIN_EMAIL || !config.ADMIN_PASSWORD) {
    logger.warn("No admin account: set ADMIN_EMAIL and ADMIN_PASSWORD")
    return
  }
  const email = z.email().safeParse(config.ADMIN_EMAIL.trim().toLowerCase())
  if (!email.success) {
    // Signing in needs the "@" to tell an email from a phone number
    console.error(
      `❌ ADMIN_EMAIL must be an email address such as admin@example.com, not "${config.ADMIN_EMAIL}"`,
    )
    process.exit(1)
  }
  await db
    .insert(users)
    .values({
      email: email.data,
      name: "Admin",
      role: "admin",
      passwordHash: await Bun.password.hash(config.ADMIN_PASSWORD),
    })
    .onConflictDoUpdate({ target: users.email, set: { role: "admin" } })
  logger.info("✅ Admin account ready", { email: email.data })
}

async function seedDemo() {
  const settings = await getStoreSettings()
  if (settings.demoSeededAt) return
  logger.info("Loading demo catalog...")

  // Images first: they are files, so they can't be part of the transaction
  const images = new Map<string, string>()
  for (const { slug, name, focusY } of demoProducts) {
    const file = path.join(import.meta.dir, "../seed/images", `${slug}.jpg`)
    const row = await storeImage(
      await Bun.file(file).arrayBuffer(),
      `${slug}.jpg`,
      { alt: name, focusY },
    )
    images.set(slug, row.id)
  }
  const imageOf = (slug: string) => {
    const id = images.get(slug)
    if (!id) throw new Error(`No seed image for ${slug}`)
    return id
  }

  await db.transaction(async (tx) => {
    const categoryRows = await tx
      .insert(categories)
      .values(demoCategories.map((item, position) => ({ ...item, position })))
      .returning()
    const categoryIds = new Map(categoryRows.map((row) => [row.slug, row.id]))

    for (const [index, demo] of demoProducts.entries()) {
      const { category, variants, focusY: _, ...values } = demo
      // Spread creation times so that "newest" has a stable, sensible order
      const createdAt = new Date(Date.now() - index * 3600_000)
      const [product] = await tx
        .insert(products)
        .values({
          ...values,
          categoryId: categoryIds.get(category),
          status: "active",
          createdAt,
        })
        .returning()
      if (!product) throw new Error("Insert returned no row")
      await tx.insert(productImages).values({
        productId: product.id,
        mediaId: imageOf(demo.slug),
        position: 0,
      })
      await tx.insert(productVariants).values(
        variants.map((variant, position) => ({
          ...variant,
          productId: product.id,
          position,
          sku: `AR-${String(index + 1).padStart(3, "0")}-${position + 1}`,
        })),
      )
    }

    await tx
      .insert(slides)
      .values(
        [
          "maroon-stripe-tote",
          "ocean-ombre-sling",
          "granny-square-tote",
          "blue-blossom-pouch",
        ].map((slug, position) => ({ mediaId: imageOf(slug), position })),
      )
    await tx.insert(galleryItems).values(
      demoProducts.map(({ slug, name }, position) => ({
        mediaId: imageOf(slug),
        caption: name,
        position,
      })),
    )
    await tx.insert(pages).values(
      demoPages.map((page, position) => ({
        ...page,
        published: true,
        position,
      })),
    )
    await tx.insert(shippingMethods).values([
      {
        name: "Reguler",
        description: "2 sampai 4 hari kerja",
        basePrice: 15_000,
        pricePerKg: 10_000,
        position: 0,
      },
      {
        name: "Ekspres",
        description: "Hari kerja berikutnya di sebagian besar kota",
        basePrice: 32_000,
        pricePerKg: 24_000,
        position: 1,
      },
    ])
    await tx.insert(vouchers).values({
      code: "RAJUT10",
      type: "percent",
      value: 10,
      minSubtotal: 100_000,
      maxDiscount: 50_000,
    })
    await tx.insert(bankAccounts).values({
      bank: "Bank Contoh",
      number: "000-000-0000",
      holder: "GANTI DI PENGATURAN",
      position: 0,
    })
    await tx.update(storeSettings).set({
      heroTitle: "Apa pun yang Anda mau, kami rajut dengan tangan",
      heroText:
        "Tas, topi, dompet, gantungan kunci, atau ide Anda sendiri. Setiap barang dibuat satu per satu sesuai permintaan.",
      metaDescription:
        "Rajutan tangan sesuai permintaan: tas, topi, dompet, gantungan kunci, dan ide Anda sendiri.",
      demoSeededAt: new Date(),
    })
  })
  logger.info("✅ Demo catalog loaded")
}

await createAdmin()
if (config.SEED_DEMO) await seedDemo()

// A new version may expect other data than what is cached
await redis.connect()
await invalidateCache()
redis.close()
await closeDatabase()
