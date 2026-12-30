import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { Badge, QueryView } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { formatPrice, plural } from "@/lib/format"
import { AdminHeader, Card } from "./parts"
import { SalesChart } from "./SalesChart"

export function DashboardPage() {
  const dashboard = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => unwrap(api.GET("/api/admin/dashboard")),
  })
  return (
    <>
      <AdminHeader title="Dashboard" />
      <QueryView query={dashboard}>
        {(data) => {
          const tasks = [
            {
              to: "/admin/orders?status=payment_review",
              count: data.toReview,
              label: "Payments to check",
            },
            {
              to: "/admin/orders?status=processing",
              count: data.toShip,
              label: "Orders to ship",
            },
            {
              to: "/admin/orders?status=pending_payment",
              count: data.awaitingPayment,
              label: "Waiting for payment",
            },
            {
              to: "/admin/messages",
              count: data.unreadMessages,
              label: "Unread messages",
            },
          ]
          return (
            <div className="space-y-6">
              <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                {tasks.map(({ to, count, label }) => (
                  <li key={to}>
                    <Link
                      to={to}
                      className="block rounded-xl border-2 border-secondary/60 px-5 py-4 hover:bg-blush"
                    >
                      <span className="block text-ink-soft">{label}</span>
                      <span className="block font-semibold text-3xl">
                        {count}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>

              <SalesChart days={data.daily} />

              <div className="grid gap-6 xl:grid-cols-2">
                <Card title="Best sellers">
                  {data.topProducts.length === 0 ? (
                    <p className="text-ink-soft">No sales yet.</p>
                  ) : (
                    <ol className="space-y-2.5">
                      {data.topProducts.map((item) => (
                        <li
                          key={item.productName}
                          className="flex justify-between gap-4"
                        >
                          <span>{item.productName}</span>
                          <span className="whitespace-nowrap text-ink-soft">
                            {item.quantity} sold, {formatPrice(item.revenue)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </Card>
                <Card title="Low stock">
                  {data.lowStock.length === 0 ? (
                    <p className="text-ink-soft">Everything is well stocked.</p>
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
                              ? "Sold out"
                              : `${plural(item.stock, "piece")} left`}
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
