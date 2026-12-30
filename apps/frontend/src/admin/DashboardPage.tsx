import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { Alert, Badge, QueryView } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { useStorefront } from "@/lib/hooks"
import { AdminHeader, Card } from "./parts"
import { SalesChart } from "./SalesChart"

export function DashboardPage() {
  const store = useStorefront().data?.store
  const dashboard = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => unwrap(api.GET("/api/admin/dashboard")),
  })
  return (
    <>
      <AdminHeader title="Dasbor" />
      <QueryView query={dashboard}>
        {(data) => {
          const tasks = [
            {
              to: "/admin/orders?status=payment_review",
              count: data.toReview,
              label: "Pembayaran diperiksa",
            },
            {
              to: "/admin/orders?status=processing",
              count: data.toShip,
              label: "Perlu dikirim",
            },
            {
              to: "/admin/orders?status=pending_payment",
              count: data.awaitingPayment,
              label: "Menunggu pembayaran",
            },
            {
              to: "/admin/custom?status=new",
              count: data.newRequests,
              label: "Permintaan custom baru",
            },
          ]
          return (
            <div className="space-y-6">
              {store && !store.whatsapp && (
                <Alert>
                  Nomor WhatsApp toko belum diisi, jadi pelanggan belum bisa
                  menghubungi Anda.{" "}
                  <Link
                    to="/admin/settings"
                    className="font-semibold underline underline-offset-4"
                  >
                    Isi di Pengaturan
                  </Link>
                </Alert>
              )}
              <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                {tasks.map(({ to, count, label }) => (
                  <li key={to}>
                    <Link
                      to={to}
                      className="flex h-full flex-col justify-between rounded-xl border-2 border-secondary/60 px-5 py-4 hover:bg-blush"
                    >
                      <span className="text-ink-soft">{label}</span>
                      <span className="font-semibold text-3xl">{count}</span>
                    </Link>
                  </li>
                ))}
              </ul>

              <SalesChart days={data.daily} />

              <div className="grid gap-6 xl:grid-cols-2">
                <Card title="Paling laris">
                  {data.topProducts.length === 0 ? (
                    <p className="text-ink-soft">Belum ada penjualan.</p>
                  ) : (
                    <ol className="space-y-2.5">
                      {data.topProducts.map((item) => (
                        <li
                          key={item.productName}
                          className="flex justify-between gap-4"
                        >
                          <span>{item.productName}</span>
                          <span className="whitespace-nowrap text-ink-soft">
                            {item.quantity} terjual, {formatPrice(item.revenue)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </Card>
                <Card title="Stok menipis">
                  {data.lowStock.length === 0 ? (
                    <p className="text-ink-soft">
                      Semua stok aman. Barang yang dibuat sesuai pesanan tidak
                      dihitung.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {data.lowStock.map((item) => (
                        <li
                          key={item.productId + item.variantName}
                          className="flex items-start justify-between gap-4"
                        >
                          <Link
                            to={`/admin/products/${item.productId}`}
                            className="hover:text-main-strong hover:underline"
                          >
                            {item.productName}
                            {item.variantName && `, ${item.variantName}`}
                          </Link>
                          <Badge tone={item.stock === 0 ? "red" : "amber"}>
                            {item.stock === 0
                              ? "Habis"
                              : `Tersisa ${item.stock}`}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          )
        }}
      </QueryView>
    </>
  )
}
