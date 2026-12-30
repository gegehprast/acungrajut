import { type OrderStatus, statusLabels } from "@/lib/format"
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
