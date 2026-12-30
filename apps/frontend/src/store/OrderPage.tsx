import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link, useParams, useSearchParams } from "react-router"
import { Icon } from "@/components/icons"
import { StatusBadge } from "@/components/StatusBadge"
import { Alert, Button, Photo, QueryView } from "@/components/ui"
import { ShopChat } from "@/components/WhatsApp"
import { api, type Schemas, unwrap, uploadFile } from "@/lib/api"
import {
  formatDateTime,
  formatPrice,
  type OrderStatus,
  statusLabels,
} from "@/lib/format"
import { useTitle } from "@/lib/hooks"
import { showError, showToast } from "@/lib/toast"
import { formatPhone } from "@/lib/whatsapp"
import { Container, PageHeader } from "./Layout"
import { OrderTotals } from "./OrderTotals"

type Order = Schemas["Order"]

export function OrderPage() {
  const { number = "" } = useParams()
  const [search] = useSearchParams()
  const key = search.get("key") ?? undefined
  useTitle(`Pesanan ${number}`)
  const params = { path: { number }, query: key ? { key } : {} }
  const order = useQuery({
    queryKey: ["order", number, key],
    queryFn: () => unwrap(api.GET("/api/orders/{number}", { params })),
  })

  return (
    <>
      <PageHeader title="Pesanan Anda">{number}</PageHeader>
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
    onSuccess: () => showToast("Pesanan Anda dibatalkan"),
    onError: showError,
    onSettled: refresh,
  })
  const received = useMutation({
    mutationFn: () =>
      unwrap(api.POST("/api/orders/{number}/received", { params })),
    onSuccess: () => showToast("Semoga Anda suka rajutannya!"),
    onError: showError,
    onSettled: refresh,
  })

  return (
    <>
      {order.status === "cancelled" ? (
        <Alert>
          Pesanan ini dibatalkan.{" "}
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
              Terima kasih! Pembayaran Anda sedang kami periksa. Kami kabari
              lewat WhatsApp begitu sudah dikonfirmasi.
            </Alert>
          )}
          {order.status === "shipped" && (
            <div className="rounded-xl bg-blush p-6">
              <p className="text-lg">
                Pesanan Anda sedang dikirim lewat {order.shippingMethod}.
                {order.trackingNumber && (
                  <>
                    {" "}
                    Nomor resi: <strong>{order.trackingNumber}</strong>
                  </>
                )}
              </p>
              <Button
                className="mt-4"
                busy={received.isPending}
                onClick={() => received.mutate()}
              >
                Sudah saya terima
              </Button>
            </div>
          )}

          {order.status !== "cancelled" && (
            <OrderChat order={order} orderKey={orderKey} />
          )}

          <section>
            <h2 className="mb-4 font-semibold text-2xl">Barang</h2>
            <ul className="space-y-4">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4">
                  <Photo
                    image={item.image}
                    sizes="80px"
                    className="size-20 rounded-lg border-4 border-secondary"
                  />
                  <div className="flex-1">
                    {item.productSlug ? (
                      <Link
                        to={`/products/${item.productSlug}`}
                        className="font-medium hover:text-main-strong"
                      >
                        {item.productName}
                      </Link>
                    ) : (
                      <p className="font-medium">{item.productName}</p>
                    )}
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
            <h2 className="mb-4 font-semibold text-2xl">Riwayat</h2>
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
            <h2 className="font-semibold text-xl">Ringkasan</h2>
            <StatusBadge status={order.status} />
          </div>
          <OrderTotals {...order} />
          <div>
            <h3 className="mb-1 font-medium">Pengiriman</h3>
            <address className="text-ink-soft not-italic">
              {order.recipient}
              <br />
              {order.addressLine}
              <br />
              {order.city}, {order.province} {order.postalCode}
              <br />
              {formatPhone(order.phone)}
            </address>
          </div>
          {order.status === "pending_payment" && (
            <Button
              variant="danger"
              size="sm"
              busy={cancel.isPending}
              onClick={() => {
                if (confirm("Batalkan pesanan ini?")) cancel.mutate()
              }}
            >
              Batalkan pesanan
            </Button>
          )}
        </aside>
      </div>
    </>
  )
}

const chatAbout: Partial<Record<OrderStatus, [text: string, why: string]>> = {
  pending_payment: [
    "saya sudah memesan",
    "Kabari kami di WhatsApp, supaya tautan pesanan ini juga tersimpan di chat Anda.",
  ],
  payment_review: [
    "saya sudah membayar pesanan",
    "Kabari kami di WhatsApp bahwa Anda sudah membayar.",
  ],
}

function OrderChat({ order, orderKey }: { order: Order; orderKey?: string }) {
  const [text, why] = chatAbout[order.status] ?? [
    "saya mau bertanya tentang pesanan",
    "Ada pertanyaan tentang pesanan ini?",
  ]
  const query = orderKey ? `?key=${encodeURIComponent(orderKey)}` : ""
  return (
    <ShopChat
      text={`Halo, ${text} ${order.number} (${formatPrice(order.total)}).\n\n${location.origin}/orders/${order.number}${query}`}
      button={
        chatAbout[order.status] ? "Kabari di WhatsApp" : "Tanya di WhatsApp"
      }
    >
      {why}
    </ShopChat>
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
    onSuccess: () => showToast("Bukti pembayaran kami terima, terima kasih!"),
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
      showToast("Browser ini tidak bisa menyalin", "error")
    }
  }

  return (
    <section className="rounded-xl border-4 border-secondary p-6 shadow-item">
      {wasRejected && (
        <Alert className="mb-5">
          Pembayaran Anda belum bisa kami konfirmasi. {rejected.note}
        </Alert>
      )}
      <h2 className="font-semibold text-2xl">
        Transfer {formatPrice(order.total)}
      </h2>
      {order.expiresAt && (
        <p className="mt-1 text-ink-soft">
          Sebelum {formatDateTime(order.expiresAt)}. Setelah itu pesanan
          dibatalkan otomatis.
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
              {copied === account.number ? "Tersalin" : "Salin nomor"}
            </Button>
          </li>
        ))}
      </ul>
      <label
        className={`mt-5 flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-main-strong px-6 py-3.5 font-semibold text-lg text-white hover:bg-main-dark has-focus-visible:outline-3 ${upload.isPending ? "animate-pulse" : ""}`}
      >
        <Icon name="image" />
        {upload.isPending ? "Mengunggah..." : "Unggah bukti pembayaran"}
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
