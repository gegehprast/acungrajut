import { mkdir, rm } from "node:fs/promises"
import path from "node:path"
import { count, desc, eq, ilike } from "drizzle-orm"
import sharp, { type Sharp } from "sharp"
import { config } from "@/config"
import { attempt } from "@/core/attempt"
import { invalidateCache } from "@/core/cache"
import { NotFoundError, ValidationError } from "@/core/errors"
import { likePattern } from "@/core/http"
import { db } from "@/db/client"
import { type Media, media } from "@/db/schemas"

export const UPLOADS_DIR = path.join(config.STORAGE_DIR, "uploads")
/** Payment proofs. Never served by nginx, only through an authorized route. */
export const PRIVATE_DIR = path.join(config.STORAGE_DIR, "private")

const WIDTHS = [320, 640, 1080, 1600]
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "avif", "heif", "gif"])

export interface Image {
  id: string
  src: string
  srcSet: string
  width: number
  height: number
  alt: string
  focus: string
  placeholder: string
}

/** Smaller originals are not enlarged, so not every width exists */
function widthsFor(originalWidth: number): number[] {
  const smaller = WIDTHS.filter((width) => width < originalWidth)
  const largest = Math.min(originalWidth, WIDTHS.at(-1) ?? originalWidth)
  return smaller.includes(largest) ? smaller : [...smaller, largest]
}

/** Everything the frontend needs for a responsive <img> */
export function toImage(row: Media): Image {
  const urls = widthsFor(row.width).map((width) => ({
    width,
    url: `/uploads/${row.id}/${width}.webp`,
  }))
  const fallback = urls.findLast(({ width }) => width <= 1080) ?? urls[0]
  return {
    id: row.id,
    src: fallback?.url ?? "",
    srcSet: urls.map(({ url, width }) => `${url} ${width}w`).join(", "),
    width: row.width,
    height: row.height,
    alt: row.alt,
    focus: `${row.focusX}% ${row.focusY}%`,
    placeholder: row.placeholder,
  }
}

/** Decode an upload. The declared type is ignored, only the content counts. */
async function decode(data: ArrayBuffer | Uint8Array): Promise<Sharp> {
  const image = sharp(data, { limitInputPixels: 50_000_000 })
  const format = await image.metadata().then(
    (metadata) => metadata.format,
    () => undefined,
  )
  if (!format || !ALLOWED_FORMATS.has(format)) {
    throw new ValidationError("Silakan unggah gambar JPG, PNG, atau WebP")
  }
  return image.autoOrient()
}

export async function storeImage(
  data: ArrayBuffer | Uint8Array,
  filename: string,
  extra: { alt?: string; focusX?: number; focusY?: number } = {},
): Promise<Media> {
  // Re-encoding also strips EXIF data such as GPS coordinates
  const image = await decode(data)
  const { data: pixels, info } = await image
    .clone()
    .resize({ width: WIDTHS.at(-1), withoutEnlargement: true })
    .png({ compressionLevel: 0 })
    .toBuffer({ resolveWithObject: true })

  const id = crypto.randomUUID()
  const directory = path.join(UPLOADS_DIR, id)
  await mkdir(directory, { recursive: true })
  try {
    await Promise.all(
      widthsFor(info.width).map((width) =>
        sharp(pixels)
          .resize({ width })
          .webp({ quality: 78 })
          .toFile(path.join(directory, `${width}.webp`)),
      ),
    )
    const tiny = await sharp(pixels)
      .resize({ width: 16 })
      .webp({ quality: 40 })
      .toBuffer()
    const [row] = await db
      .insert(media)
      .values({
        id,
        filename: filename.slice(0, 200),
        width: info.width,
        height: info.height,
        placeholder: `data:image/webp;base64,${tiny.toString("base64")}`,
        ...extra,
      })
      .returning()
    if (!row) throw new Error("Insert returned no row")
    return row
  } catch (error) {
    await rm(directory, { recursive: true, force: true })
    throw error
  }
}

export const uploadMedia = (file: File) =>
  attempt("uploadMedia", async () =>
    storeImage(await file.arrayBuffer(), file.name, {
      alt: file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "),
    }),
  )

export const listMedia = (query: {
  page: number
  pageSize: number
  search?: string
}) =>
  attempt("listMedia", async () => {
    const where = query.search
      ? ilike(media.alt, likePattern(query.search))
      : undefined
    const [items, [totals]] = await Promise.all([
      db
        .select()
        .from(media)
        .where(where)
        .orderBy(desc(media.createdAt), media.id)
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      db.select({ total: count() }).from(media).where(where),
    ])
    return { items, total: totals?.total ?? 0 }
  })

export const updateMedia = (
  id: string,
  input: { alt: string; focusX: number; focusY: number },
) =>
  attempt("updateMedia", async () => {
    const [row] = await db
      .update(media)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(media.id, id))
      .returning()
    if (!row) throw new NotFoundError("Gambar tidak ditemukan")
    await invalidateCache()
    return row
  })

export const deleteMedia = (id: string) =>
  attempt("deleteMedia", async () => {
    const [row] = await db.delete(media).where(eq(media.id, id)).returning()
    if (!row) throw new NotFoundError("Gambar tidak ditemukan")
    await rm(path.join(UPLOADS_DIR, row.id), { recursive: true, force: true })
    await invalidateCache()
  })

/** Store a payment proof outside the public uploads directory */
export async function storePrivateImage(file: File): Promise<string> {
  const image = await decode(await file.arrayBuffer())
  const name = `${crypto.randomUUID()}.webp`
  await mkdir(PRIVATE_DIR, { recursive: true })
  await image
    .resize({
      width: 1600,
      height: 1600,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 80 })
    .toFile(path.join(PRIVATE_DIR, name))
  return name
}
