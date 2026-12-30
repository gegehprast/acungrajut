import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useParams } from "react-router"
import { StatusBadge } from "@/components/StatusBadge"
import {
  Button,
  Form,
  Input,
  Modal,
  Photo,
  QueryView,
  Textarea,
} from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import {
  formatDateTime,
  formatPrice,
  type OrderStatus,
  statusLabels,
} from "@/lib/format"
import { showToast } from "@/lib/toast"
import { OrderTotals } from "@/store/OrderTotals"
import { AdminHeader, Card } from "./parts"

type Order = Schemas["AdminOrder"]

export function OrderPage() {
  const { number = "" } = useParams()
  const order = useQuery({
    queryKey: ["admin", "orders", number],
    queryFn: () =>
      unwrap(
        api.GET("/api/admin/orders/{number}", {
          params: { path: { number } },
        }),
      ),
  })
  return (
    <>
      <AdminHeader
        title={number}
        back={{ to: "/admin/orders", label: "Orders" }}
      >
        {order.data && <StatusBadge status={order.data.status} />}
      </AdminHeader>
      <QueryView query={order}>
        {(data) => <OrderDetails order={data} />}
      </QueryView>
    </>
  )
}

/** What each step is called as a button, depending on where the order is */
function actionLabel(from: OrderStatus, to: OrderStatus): string {
  switch (to) {
    case "processing":
      return "Confirm payment"
    case "pending_payment":
      return "Reject proof"
    case "shipped":
      return "Mark as shipped"
    case "completed":
      return "Mark as completed"
    case "cancelled":
      return from === "processing" ? "Cancel and refund" : "Cancel order"
    default:
      return statusLabels[to]
  }
}

function OrderDetails({ order }: { order: Order }) {
  const [action, setAction] = useState<OrderStatus | null>(null)
  // Only customers submit a proof
  const actions = order.nextStatuses.filter(
    (status) => status !== "payment_review",
  )
  const proof = `/api/orders/${order.number}/payment-proof`

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        {actions.length > 0 && (
          <Card title="Next step">
            <div className="flex flex-wrap gap-3">
              {actions.map((status) => (
                <Button
                  key={status}
                  variant={
                    status === "cancelled"
                      ? "danger"
                      : status === "pending_payment"
                        ? "secondary"
                        : "primary"
                  }
                  onClick={() => setAction(status)}
                >
                  {actionLabel(order.status, status)}
                </Button>
              ))}
            </div>
          </Card>
        )}

        {order.hasPaymentProof && (
          <Card title="Payment proof">
            <a href={proof} target="_blank" rel="noreferrer">
              <img
                src={proof}
                alt="Payment proof sent by the customer"
                className="max-h-96 rounded-lg border-2 border-secondary"
              />
            </a>
          </Card>
        )}

        <Card title="Items">
          <ul className="space-y-4">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center gap-4">
                <Photo
                  image={item.image}
                  sizes="64px"
                  className="size-16 rounded-lg"
                />
                <div className="flex-1">
                  <p className="font-medium">
                    {item.productName}
                    {item.variantName && `, ${item.variantName}`}
                  </p>
                  <p className="text-ink-soft">
                    {item.sku}, {item.quantity} × {formatPrice(item.price)}
                  </p>
                </div>
                <p className="font-medium">
                  {formatPrice(item.price * item.quantity)}
                </p>
              </li>
            ))}
          </ul>
          <OrderTotals {...order} className="mt-5 ml-auto max-w-xs" />
        </Card>

        <Card title="History">
          <ol className="space-y-3">
            {order.events.map((event) => (
              <li key={event.id}>
                <span className="font-medium">
                  {statusLabels[event.status]}
                </span>
                <span className="text-ink-soft">
                  {" "}
                  by {event.actor}, {formatDateTime(event.createdAt)}
                </span>
                {event.note && <p>{event.note}</p>}
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="space-y-6">
        <Card title="Customer">
          <p className="font-medium">{order.recipient}</p>
          <p>
            <a
              href={`mailto:${order.email}`}
              className="text-main-strong hover:underline"
            >
              {order.email}
            </a>
          </p>
          <p>{order.phone}</p>
          <address className="mt-4 text-ink-soft not-italic">
            {order.addressLine}
            <br />
            {order.city}, {order.province} {order.postalCode}
          </address>
          {order.note && (
            <p className="mt-4 rounded-lg bg-blush px-4 py-3">“{order.note}”</p>
          )}
        </Card>
        <Card title="Details">
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 [&_dt]:text-ink-soft">
            <dt>Placed</dt>
            <dd>{formatDateTime(order.createdAt)}</dd>
            {order.paidAt && (
              <>
                <dt>Paid</dt>
                <dd>{formatDateTime(order.paidAt)}</dd>
              </>
            )}
            {order.expiresAt && (
              <>
                <dt>Pay before</dt>
                <dd>{formatDateTime(order.expiresAt)}</dd>
              </>
            )}
            <dt>Shipping</dt>
            <dd>{order.shippingMethod}</dd>
            {order.trackingNumber && (
              <>
                <dt>Tracking</dt>
                <dd>{order.trackingNumber}</dd>
              </>
            )}
          </dl>
        </Card>
      </div>

      {action && (
        <ActionForm
          order={order}
          status={action}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  )
}

function ActionForm({
  order,
  status,
  onClose,
}: {
  order: Order
  status: OrderStatus
  onClose: () => void
}) {
  const client = useQueryClient()
  const label = actionLabel(order.status, status)
  const customerSeesNote =
    status === "cancelled" || status === "pending_payment"

  async function submit(values: Record<string, string>) {
    try {
      await unwrap(
        api.POST("/api/admin/orders/{number}/status", {
          params: { path: { number: order.number } },
          body: {
            status,
            note: values.note ?? "",
            trackingNumber: values.trackingNumber,
          },
        }),
      )
      showToast("The order was updated")
      onClose()
    } finally {
      client.invalidateQueries({ queryKey: ["admin"] })
    }
  }

  return (
    <Modal title={label} onClose={onClose}>
      <Form onSubmit={submit} className="space-y-5">
        {(busy) => (
          <>
            {status === "cancelled" && (
              <p>
                The items go back in stock.
                {order.paidAt &&
                  " Transfer the money back yourself: it isn't refunded automatically."}
              </p>
            )}
            {status === "shipped" && (
              <Input
                label="Tracking number"
                name="trackingNumber"
                hint="Sent to the customer by email"
              />
            )}
            <Textarea
              label={customerSeesNote ? "Reason" : "Note (optional)"}
              name="note"
              rows={3}
              hint={
                customerSeesNote
                  ? "Sent to the customer by email"
                  : "Visible to the customer on the order page"
              }
            />
            <Button
              type="submit"
              busy={busy}
              variant={status === "cancelled" ? "danger" : "primary"}
            >
              {label}
            </Button>
          </>
        )}
      </Form>
    </Modal>
  )
}
