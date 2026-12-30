import type { Schemas } from "./api"

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
})

export const formatPrice = (amount: number) => rupiah.format(amount)

const compact = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
})
export const formatCompact = (amount: number) => compact.format(amount)

const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
})
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" })

export const formatDateTime = (value: string) =>
  dateTime.format(new Date(value))
export const formatDate = (value: string) => date.format(new Date(value))

export type OrderStatus = Schemas["OrderStatus"]

export const statusLabels: Record<OrderStatus, string> = {
  pending_payment: "Waiting for payment",
  payment_review: "Checking payment",
  processing: "Being prepared",
  shipped: "Shipped",
  completed: "Completed",
  cancelled: "Cancelled",
}

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`
