import { z } from "zod"
import { DateTime } from "@/core/http"
import { orderStatus } from "@/db/schemas"

/** Schemas used by more than one route file */

export const Email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Masukkan alamat email yang benar"))

export const Phone = z
  .string()
  .trim()
  .regex(/^\+?[\d\s-]{8,20}$/, "Masukkan nomor telepon yang benar")

const requiredText = (max: number) =>
  z.string().trim().min(1, "Wajib diisi").max(max)

export const RequiredText = requiredText

export const Rupiah = z.number().int().min(0).max(1_000_000_000)

/** What every checkout needs, for the cart and for custom work */
export const CheckoutBodySchema = z.object({
  email: Email,
  recipient: RequiredText(100),
  phone: Phone,
  addressLine: RequiredText(300),
  city: RequiredText(100),
  province: RequiredText(100),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "Kode pos terdiri dari 5 angka"),
  note: z.string().trim().max(500),
  shippingMethodId: z.uuid("Pilih metode pengiriman"),
  expectedTotal: z.number().int().min(0),
})

export const ShippingOptionSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    cost: z.number(),
  })
  .meta({ id: "ShippingOption" })

export const ImageSchema = z
  .object({
    id: z.string(),
    src: z.string(),
    srcSet: z.string(),
    width: z.number(),
    height: z.number(),
    alt: z.string(),
    focus: z.string().meta({ description: "CSS object-position" }),
    placeholder: z.string().meta({ description: "Blurred preview, data URI" }),
  })
  .meta({ id: "Image" })

export const ProductCardSchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    price: z.number(),
    maxPrice: z.number(),
    compareAtPrice: z.number().nullable(),
    inStock: z.boolean(),
    madeToOrder: z.boolean(),
    image: ImageSchema.nullable(),
  })
  .meta({ id: "ProductCard" })

export const OrderStatusSchema = z
  .enum(orderStatus.enumValues)
  .meta({ id: "OrderStatus" })

export const OrderSummarySchema = z
  .object({
    id: z.string(),
    number: z.string(),
    status: OrderStatusSchema,
    recipient: z.string(),
    email: z.string(),
    total: z.number(),
    itemCount: z.number(),
    createdAt: DateTime,
  })
  .meta({ id: "OrderSummary" })

/** Fields that customers and staff both see */
export const OrderBaseSchema = z.object({
  id: z.string(),
  number: z.string(),
  status: OrderStatusSchema,
  email: z.string(),
  recipient: z.string(),
  phone: z.string(),
  addressLine: z.string(),
  city: z.string(),
  province: z.string(),
  postalCode: z.string(),
  note: z.string(),
  shippingMethod: z.string(),
  trackingNumber: z.string(),
  voucherCode: z.string().nullable(),
  subtotal: z.number(),
  discount: z.number(),
  shippingCost: z.number(),
  total: z.number(),
  hasPaymentProof: z.boolean(),
  expiresAt: DateTime.nullable(),
  paidAt: DateTime.nullable(),
  createdAt: DateTime,
  items: z.array(
    z.object({
      id: z.string(),
      productSlug: z.string(),
      productName: z.string(),
      variantName: z.string(),
      sku: z.string(),
      price: z.number(),
      quantity: z.number(),
      image: ImageSchema.nullable(),
    }),
  ),
})

export const OrderEventSchema = z.object({
  id: z.string(),
  status: OrderStatusSchema,
  note: z.string(),
  createdAt: DateTime,
})

export const BankAccountSchema = z.object({
  id: z.string(),
  bank: z.string(),
  number: z.string(),
  holder: z.string(),
})

export const PageSchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    title: z.string(),
    summary: z.string(),
    body: z.string(),
    published: z.boolean(),
    position: z.number(),
    updatedAt: DateTime,
  })
  .meta({ id: "Page" })
