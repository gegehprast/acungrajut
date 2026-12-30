import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link, useParams } from "react-router"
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
import { formatPhone, whatsappLink } from "@/lib/whatsapp"
import { OrderTotals } from "@/store/OrderTotals"
import { AdminHeader, Card, CustomerMessage } from "./parts"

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
        back={{ to: "/admin/orders", label: "Pesanan" }}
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
      return "Konfirmasi pembayaran"
    case "pending_payment":
      return "Tolak bukti"
    case "shipped":
      return "Tandai dikirim"
    case "completed":
      return "Tandai selesai"
    case "cancelled":
      return from === "processing"
        ? "Batalkan dan kembalikan dana"
        : "Batalkan pesanan"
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
          <Card title="Langkah berikutnya">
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

        <Card title="Kabari pelanggan">
          <CustomerMessage
            // Starts again with the text for the new status
            key={order.customerMessage}
            phone={order.phone}
            text={order.customerMessage}
          />
        </Card>

        {order.hasPaymentProof && (
          <Card title="Bukti pembayaran">
            <a href={proof} target="_blank" rel="noreferrer">
              <img
                src={proof}
                alt="Bukti pembayaran dari pelanggan"
                className="max-h-96 rounded-lg border-2 border-secondary"
              />
            </a>
          </Card>
        )}

        <Card title="Barang">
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
                    {item.sku.startsWith("RC-") ? (
                      <Link
                        to={`/admin/custom/${item.sku}`}
                        className="text-main-strong hover:underline"
                      >
                        {item.sku}
                      </Link>
                    ) : (
                      item.sku
                    )}
                    , {item.quantity} × {formatPrice(item.price)}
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

        <Card title="Riwayat">
          <ol className="space-y-3">
            {order.events.map((event) => (
              <li key={event.id}>
                <span className="font-medium">
                  {statusLabels[event.status]}
                </span>
                <span className="text-ink-soft">
                  {" "}
                  oleh {event.actor}, {formatDateTime(event.createdAt)}
                </span>
                {event.note && <p>{event.note}</p>}
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="space-y-6">
        <Card title="Pelanggan">
          <p className="font-medium">{order.recipient}</p>
          <p>
            <a
              href={whatsappLink(order.phone)}
              target="_blank"
              rel="noreferrer"
              className="text-main-strong hover:underline"
            >
              {formatPhone(order.phone)}
            </a>
          </p>
          <address className="mt-4 text-ink-soft not-italic">
            {order.addressLine}
            <br />
            {order.city}, {order.province} {order.postalCode}
          </address>
          {order.note && (
            <p className="mt-4 rounded-lg bg-blush px-4 py-3">“{order.note}”</p>
          )}
        </Card>
        <Card title="Rincian">
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 [&_dt]:text-ink-soft">
            <dt>Dibuat</dt>
            <dd>{formatDateTime(order.createdAt)}</dd>
            {order.paidAt && (
              <>
                <dt>Dibayar</dt>
                <dd>{formatDateTime(order.paidAt)}</dd>
              </>
            )}
            {order.expiresAt && (
              <>
                <dt>Batas bayar</dt>
                <dd>{formatDateTime(order.expiresAt)}</dd>
              </>
            )}
            <dt>Pengiriman</dt>
            <dd>{order.shippingMethod}</dd>
            {order.trackingNumber && (
              <>
                <dt>Nomor resi</dt>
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
      showToast("Pesanan sudah diperbarui. Jangan lupa kabari pelanggan.")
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
                Barang dari stok dikembalikan ke stok.
                {order.paidAt &&
                  " Kembalikan uangnya secara manual, karena tidak ada pengembalian otomatis."}
              </p>
            )}
            {status === "shipped" && (
              <Input
                label="Nomor resi"
                name="trackingNumber"
                hint="Ikut ditulis di pesan untuk pelanggan"
              />
            )}
            <Textarea
              label={customerSeesNote ? "Alasan" : "Catatan (opsional)"}
              name="note"
              rows={3}
              hint={
                customerSeesNote
                  ? "Ikut ditulis di pesan untuk pelanggan"
                  : "Terlihat oleh pelanggan di halaman pesanan"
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
