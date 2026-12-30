import { and, asc, count, desc, eq } from "drizzle-orm"
import { attempt } from "@/core/attempt"
import { cached, invalidateCache } from "@/core/cache"
import { NotFoundError } from "@/core/errors"
import { publishAdminEvent } from "@/core/events"
import { db } from "@/db/client"
import {
  type BankAccount,
  bankAccounts,
  galleryItems,
  media,
  messages,
  pages,
  type StoreSettings,
  slides,
  storeSettings,
} from "@/db/schemas"
import { getFeaturedProducts, listCategories } from "./catalog.service"
import { toImage } from "./media.service"

export async function getStoreSettings(): Promise<StoreSettings> {
  const existing = await db.query.storeSettings.findFirst()
  if (existing) return existing
  await db.insert(storeSettings).values({}).onConflictDoNothing()
  const created = await db.query.storeSettings.findFirst()
  if (!created) throw new Error("Could not create store settings")
  return created
}

/** What every storefront page needs: name, contact details and menus */
export const getStorefront = () =>
  attempt("getStorefront", () =>
    cached("storefront", async () => {
      const [
        { lowStockThreshold: _low, demoSeededAt: _seeded, id: _id, ...store },
        categories,
        footerPages,
      ] = await Promise.all([
        getStoreSettings(),
        listCategories(),
        db
          .select({ slug: pages.slug, title: pages.title })
          .from(pages)
          .where(eq(pages.published, true))
          .orderBy(asc(pages.position), asc(pages.title)),
      ])
      return { store, categories, pages: footerPages }
    }),
  )

export const getHome = () =>
  attempt("getHome", () =>
    cached("home", async () => {
      const [slideRows, featured] = await Promise.all([
        db
          .select({ media })
          .from(slides)
          .innerJoin(media, eq(media.id, slides.mediaId))
          .orderBy(asc(slides.position)),
        getFeaturedProducts(),
      ])
      return { slides: slideRows.map((row) => toImage(row.media)), featured }
    }),
  )

export const getGallery = () =>
  attempt("getGallery", () =>
    cached("gallery", async () => {
      const rows = await db
        .select({ id: galleryItems.id, caption: galleryItems.caption, media })
        .from(galleryItems)
        .innerJoin(media, eq(media.id, galleryItems.mediaId))
        .orderBy(asc(galleryItems.position))
      return rows.map(({ id, caption, media: image }) => ({
        id,
        caption,
        image: toImage(image),
      }))
    }),
  )

export const replaceSlides = (mediaIds: string[]) =>
  attempt("replaceSlides", async () => {
    await db.transaction(async (tx) => {
      await tx.delete(slides)
      if (mediaIds.length > 0) {
        await tx
          .insert(slides)
          .values(mediaIds.map((mediaId, position) => ({ mediaId, position })))
      }
    })
    await invalidateCache()
  })

export const replaceGallery = (
  items: Array<{ mediaId: string; caption: string }>,
) =>
  attempt("replaceGallery", async () => {
    await db.transaction(async (tx) => {
      await tx.delete(galleryItems)
      if (items.length > 0) {
        await tx
          .insert(galleryItems)
          .values(items.map((item, position) => ({ ...item, position })))
      }
    })
    await invalidateCache()
  })

// --- Pages -----------------------------------------------------------------

export const getPublishedPage = (slug: string) =>
  attempt("getPublishedPage", async () => {
    const page = await db.query.pages.findFirst({
      where: and(eq(pages.slug, slug), eq(pages.published, true)),
    })
    if (!page) throw new NotFoundError("Halaman tidak ditemukan")
    return page
  })

export const listPages = () =>
  attempt("listPages", async () =>
    db.select().from(pages).orderBy(asc(pages.position), asc(pages.title)),
  )

export interface PageInput {
  slug: string
  title: string
  summary: string
  body: string
  published: boolean
  position: number
}

export const savePage = (id: string | null, input: PageInput) =>
  attempt("savePage", async () => {
    const [row] = id
      ? await db
          .update(pages)
          .set({ ...input, updatedAt: new Date() })
          .where(eq(pages.id, id))
          .returning()
      : await db.insert(pages).values(input).returning()
    if (!row) throw new NotFoundError("Halaman tidak ditemukan")
    await invalidateCache()
    return { id: row.id }
  })

export const deletePage = (id: string) =>
  attempt("deletePage", async () => {
    await db.delete(pages).where(eq(pages.id, id))
    await invalidateCache()
  })

// --- Settings --------------------------------------------------------------

export const getAdminSettings = () =>
  attempt("getAdminSettings", async () => ({
    settings: await getStoreSettings(),
    bankAccounts: await db
      .select()
      .from(bankAccounts)
      .orderBy(asc(bankAccounts.position)),
  }))

export const saveSettings = (
  input: Omit<StoreSettings, "id" | "demoSeededAt">,
  accounts: Array<Pick<BankAccount, "bank" | "number" | "holder">>,
) =>
  attempt("saveSettings", async () => {
    await db.transaction(async (tx) => {
      await tx
        .insert(storeSettings)
        .values(input)
        .onConflictDoUpdate({ target: storeSettings.id, set: input })
      await tx.delete(bankAccounts)
      if (accounts.length > 0) {
        await tx
          .insert(bankAccounts)
          .values(accounts.map((item, position) => ({ ...item, position })))
      }
    })
    await invalidateCache()
  })

// --- Contact messages ------------------------------------------------------

export const sendMessage = (input: {
  name: string
  email: string
  body: string
}) =>
  attempt("sendMessage", async () => {
    await db.insert(messages).values(input)
    await publishAdminEvent({ type: "message_received", name: input.name })
  })

export const listMessages = (query: { page: number; pageSize: number }) =>
  attempt("listMessages", async () => {
    const [items, [totals]] = await Promise.all([
      db
        .select()
        .from(messages)
        .orderBy(desc(messages.createdAt))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      db.select({ total: count() }).from(messages),
    ])
    return {
      items,
      total: totals?.total ?? 0,
      page: query.page,
      pageSize: query.pageSize,
    }
  })

export const markMessage = (id: string, read: boolean) =>
  attempt("markMessage", async () => {
    await db.update(messages).set({ read }).where(eq(messages.id, id))
  })

export const deleteMessage = (id: string) =>
  attempt("deleteMessage", async () => {
    await db.delete(messages).where(eq(messages.id, id))
  })
