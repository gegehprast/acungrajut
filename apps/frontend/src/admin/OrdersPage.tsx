import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { StatusBadge } from "@/components/StatusBadge"
import { Pagination, QueryView } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import {
  formatDateTime,
  formatPrice,
  type OrderStatus,
  statusLabels,
} from "@/lib/format"
import { formatPhone } from "@/lib/whatsapp"
import {
  AdminHeader,
  FilterTabs,
  SearchBox,
  Table,
  useListParams,
} from "./parts"

const isStatus = (value: string): value is OrderStatus => value in statusLabels

export function OrdersPage() {
  const list = useListParams("status")
  const query = {
    page: list.page,
    ...(list.search && { search: list.search }),
    ...(isStatus(list.filter) && { status: list.filter }),
  }
  const orders = useQuery({
    queryKey: ["admin", "orders", query],
    queryFn: () => unwrap(api.GET("/api/admin/orders", { params: { query } })),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <AdminHeader title="Pesanan" />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <FilterTabs
          value={list.filter}
          onChange={list.setFilter}
          options={[
            { value: "", label: "Semua" },
            ...Object.entries(statusLabels).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />
        <SearchBox
          value={list.search}
          onChange={list.setSearch}
          placeholder="Nomor pesanan, nama, WhatsApp"
        />
      </div>
      <QueryView query={orders}>
        {({ items, total, page, pageSize }) => (
          <>
            <Table
              head={[
                "Pesanan",
                "Pelanggan",
                "Dibuat",
                "Jumlah",
                "Total",
                "Status",
              ]}
              empty={items.length === 0 && "Tidak ada pesanan di sini."}
            >
              {items.map((order) => (
                <tr key={order.id} className="hover:bg-blush/60">
                  <td>
                    <Link
                      to={`/admin/orders/${order.number}`}
                      className="whitespace-nowrap font-semibold text-main-strong hover:underline"
                    >
                      {order.number}
                    </Link>
                  </td>
                  <td>
                    {order.recipient}
                    <span className="block text-ink-soft text-sm">
                      {formatPhone(order.phone)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    {formatDateTime(order.createdAt)}
                  </td>
                  <td>{order.itemCount}</td>
                  <td className="whitespace-nowrap">
                    {formatPrice(order.total)}
                  </td>
                  <td>
                    <StatusBadge status={order.status} />
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination
              {...{ page, pageSize, total }}
              onChange={list.setPage}
            />
          </>
        )}
      </QueryView>
    </>
  )
}
