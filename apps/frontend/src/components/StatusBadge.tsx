import {
  type CustomStatus,
  customStatusLabels,
  type OrderStatus,
  statusLabels,
} from "@/lib/format"
import { Badge, type BadgeTone } from "./ui"

const tones: Record<OrderStatus, BadgeTone> = {
  pending_payment: "neutral",
  payment_review: "amber",
  processing: "pink",
  shipped: "blue",
  completed: "green",
  cancelled: "red",
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={tones[status]}>{statusLabels[status]}</Badge>
}

const customTones: Record<CustomStatus, BadgeTone> = {
  new: "amber",
  quoted: "pink",
  ordered: "green",
  declined: "red",
  cancelled: "neutral",
}

export function CustomStatusBadge({ status }: { status: CustomStatus }) {
  return <Badge tone={customTones[status]}>{customStatusLabels[status]}</Badge>
}
