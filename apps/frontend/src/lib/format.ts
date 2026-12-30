import type { Schemas } from "./api"

const number = new Intl.NumberFormat("id-ID")

/** Rp135.000, without the space that Intl's currency style puts in */
export const formatPrice = (amount: number) => `Rp${number.format(amount)}`

const compact = new Intl.NumberFormat("id-ID", {
  notation: "compact",
  maximumFractionDigits: 1,
})
export const formatCompact = (amount: number) => compact.format(amount)

const dateTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
})
const date = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" })

export const formatDateTime = (value: string) =>
  dateTime.format(new Date(value))
export const formatDate = (value: string) => date.format(new Date(value))

export type OrderStatus = Schemas["OrderStatus"]

export const statusLabels: Record<OrderStatus, string> = {
  pending_payment: "Menunggu pembayaran",
  payment_review: "Pembayaran diperiksa",
  processing: "Dikerjakan",
  shipped: "Dikirim",
  completed: "Selesai",
  cancelled: "Dibatalkan",
}

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export type CustomStatus = Schemas["CustomRequestStatus"]

export const customStatusLabels: Record<CustomStatus, string> = {
  new: "Menunggu penawaran",
  quoted: "Ada penawaran",
  ordered: "Dipesan",
  declined: "Tidak bisa dikerjakan",
  cancelled: "Dibatalkan",
}
