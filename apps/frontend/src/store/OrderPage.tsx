import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link, useParams, useSearchParams } from "react-router"
import { Icon } from "@/components/icons"
import { StatusBadge } from "@/components/StatusBadge"
import { Alert, Button, Photo, QueryView } from "@/components/ui"
import { api, type Schemas, unwrap, uploadFile } from "@/lib/api"
import {
  formatDateTime,
  formatPrice,
  type OrderStatus,
  statusLabels,
} from "@/lib/format"
import { useTitle } from "@/lib/hooks"
import { showError, showToast } from "@/lib/toast"
import { Container, PageHeader } from "./Layout"
import { OrderTotals } from "./OrderTotals"

type Order = Schemas["Order"]

export function OrderPage() {
  const { number = "" } = useParams()
  const [search] = useSearchParams()
  const key = search.get("key") ?? undefined
  useTitle(`Order ${number}`)
  const params = { path: { number }, query: key ? { key } : {} }
  const order = useQuery({
    queryKey: ["order", number, key],
    queryFn: () => unwrap(api.GET("/api/orders/{number}", { params })),
  })

  return (
    <>
      <PageHeader title="Your order">{number}</PageHeader>
      <Container className="max-w-5xl">
        <QueryView query={order}>
          {(data) => <OrderDetails order={data} orderKey={key} />}
        </QueryView>
      </Container>
    </>
  )
}

const steps: OrderStatus[] = [
  "pending_payment",
  "payment_review",
  "processing",
  "shipped",
  "completed",
]

function Progress({ status }: { status: OrderStatus }) {
  const current = steps.indexOf(status)
  return (
    <ol className="grid grid-cols-5 gap-1.5">
      {steps.map((step, index) => (
        <li
          key={step}
          aria-current={index === current ? "step" : undefined}
          className="text-center text-xs sm:text-base"
        >
          <span
            className={`mb-2 block h-2.5 rounded-full ${index <= current ? "bg-main-strong" : "bg-secondary/50"}`}
          />
          <span
            className={index === current ? "font-semibold" : "text-ink-soft"}
          >
            {statusLabels[step]}
          </span>
        </li>
      ))}
    </ol>
  )
}

function OrderDetails({
  order,
  orderKey,
}: {
  order: Order
  orderKey?: string
}) {
  const client = useQueryClient()
  const params = {
    path: { number: order.number },
    query: orderKey ? { key: orderKey } : {},
  }
  const refresh = () => {
    client.invalidateQueries({ queryKey: ["order", order.number] })
    client.invalidateQueries({ queryKey: ["orders"] })
  }
  const cancel = useMutation({
    mutationFn: () =>
      unwrap(api.POST("/api/orders/{number}/cancel", { params })),
    onSuccess: () => showToast("Your order was cancelled"),
    onError: showError,
    onSettled: refresh,
  })
  const received = useMutation({
    mutationFn: () =>
      unwrap(api.POST("/api/orders/{number}/received", { params })),
    onSuccess: () => showToast("Enjoy your new bag!"),
    onError: showError,
    onSettled: refresh,
  })

  return (
    <>
      {order.status === "cancelled" ? (
        <Alert>
          This order was cancelled.{" "}
          {order.events.findLast(({ status }) => status === "cancelled")?.note}
        </Alert>
      ) : (
        <Progress status={order.status} />
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="space-y-10">
          {order.status === "pending_payment" && (
            <Payment order={order} orderKey={orderKey} onDone={refresh} />
          )}
          {order.status === "payment_review" && (
            <Alert tone="info">
              Thank you! We are checking your payment and will email you as soon
              as it is confirmed.
            </Alert>
          )}
          {order.status === "shipped" && (
            <div className="rounded-xl bg-blush p-6">
              <p className="text-lg">
                Your order is on its way with {order.shippingMethod}.
                {order.trackingNumber && (
                  <>
                    {" "}
                    Tracking number: <strong>{order.trackingNumber}</strong>
                  </>
                )}
              </p>
              <Button
                className="mt-4"
                busy={received.isPending}
                onClick={() => received.mutate()}
              >
                I have received it
              </Button>
            </div>
          )}

          <section>
            <h2 className="mb-4 font-semibold text-2xl">Items</h2>
            <ul className="space-y-4">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4">
                  <Photo
                    image={item.image}
                    sizes="80px"
                    className="size-20 rounded-lg border-4 border-secondary"
                  />
                  <div className="flex-1">
                    <Link
                      to={`/products/${item.productSlug}`}
                      className="font-medium hover:text-main-strong"
                    >
                      {item.productName}
                    </Link>
                    <p className="text-ink-soft">
                      {item.variantName && `${item.variantName}, `}
                      {item.quantity} × {formatPrice(item.price)}
                    </p>
                  </div>
                  <p className="font-medium">
                    {formatPrice(item.price * item.quantity)}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="mb-4 font-semibold text-2xl">History</h2>
            <ol className="space-y-3">
              {order.events.map((event) => (
                <li key={event.id} className="flex flex-wrap gap-x-4">
                  <time className="text-ink-soft" dateTime={event.createdAt}>
                    {formatDateTime(event.createdAt)}
                  </time>
                  <span className="font-medium">
                    {statusLabels[event.status]}
                  </span>
                  {event.note && <span>{event.note}</span>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="h-fit space-y-6 rounded-xl bg-blush p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold text-xl">Summary</h2>
            <StatusBadge status={order.status} />
          </div>
          <OrderTotals {...order} />
          <div>
            <h3 className="mb-1 font-medium">Delivery</h3>
            <address className="text-ink-soft not-italic">
              {order.recipient}
              <br />
              {order.addressLine}
              <br />
              {order.city}, {order.province} {order.postalCode}
              <br />
              {order.phone}
            </address>
          </div>
          {order.status === "pending_payment" && (
            <Button
              variant="danger"
              size="sm"
              busy={cancel.isPending}
              onClick={() => {
                if (confirm("Cancel this order?")) cancel.mutate()
              }}
            >
              Cancel order
            </Button>
          )}
        </aside>
      </div>
    </>
  )
}

function Payment({
  order,
  orderKey,
  onDone,
}: {
  order: Order
  orderKey?: string
  onDone: () => void
}) {
  const [copied, setCopied] = useState("")
  const query = orderKey ? `?key=${encodeURIComponent(orderKey)}` : ""
  const upload = useMutation({
    mutationFn: (file: File) =>
      uploadFile(`/api/orders/${order.number}/payment-proof${query}`, file),
    onSuccess: () => showToast("Payment proof received, thank you!"),
    onError: showError,
    onSettled: onDone,
  })
  const rejected = order.events.at(-1)
  const wasRejected =
    order.events.length > 1 && rejected?.status === "pending_payment"

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(value)
    } catch {
      showToast("Copying isn't possible in this browser", "error")
    }
  }

  return (
    <section className="rounded-xl border-4 border-secondary p-6 shadow-item">
      {wasRejected && (
        <Alert className="mb-5">
          We could not confirm your payment. {rejected.note}
        </Alert>
      )}
      <h2 className="font-semibold text-2xl">
        Transfer {formatPrice(order.total)}
      </h2>
      {order.expiresAt && (
        <p className="mt-1 text-ink-soft">
          Before {formatDateTime(order.expiresAt)}. After that, the order is
          cancelled automatically.
        </p>
      )}
      <ul className="mt-5 space-y-3">
        {order.bankAccounts.map((account) => (
          <li
            key={account.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-blush px-4 py-3"
          >
            <div>
              <p className="font-medium">{account.bank}</p>
              <p className="text-xl tracking-wide">{account.number}</p>
              <p className="text-ink-soft">{account.holder}</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => copy(account.number)}
            >
              {copied === account.number ? "Copied" : "Copy number"}
            </Button>
          </li>
        ))}
      </ul>
      <label
        className={`mt-5 flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-main-strong px-6 py-3.5 font-semibold text-lg text-white hover:bg-main-dark has-focus-visible:outline-3 ${upload.isPending ? "animate-pulse" : ""}`}
      >
        <Icon name="image" />
        {upload.isPending ? "Uploading..." : "Upload payment proof"}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={upload.isPending}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) upload.mutate(file)
            event.target.value = ""
          }}
        />
      </label>
    </section>
  )
}
