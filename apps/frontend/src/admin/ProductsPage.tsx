import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import {
  Badge,
  type BadgeTone,
  ButtonLink,
  Pagination,
  Photo,
  QueryView,
} from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import {
  AdminHeader,
  FilterTabs,
  SearchBox,
  Table,
  useListParams,
} from "./parts"

type Status = Schemas["AdminProductRow"]["status"]

export const productStatuses: Record<
  Status,
  { label: string; tone: BadgeTone }
> = {
  active: { label: "Dijual", tone: "green" },
  draft: { label: "Draf", tone: "neutral" },
  archived: { label: "Diarsipkan", tone: "neutral" },
}

const isStatus = (value: string): value is Status => value in productStatuses

export function ProductsPage() {
  const list = useListParams("status")
  const query = {
    page: list.page,
    ...(list.search && { search: list.search }),
    ...(isStatus(list.filter) && { status: list.filter }),
  }
  const products = useQuery({
    queryKey: ["admin", "products", query],
    queryFn: () =>
      unwrap(api.GET("/api/admin/products", { params: { query } })),
    placeholderData: keepPreviousData,
  })
  return (
    <>
      <AdminHeader title="Barang">
        <ButtonLink to="/admin/products/new">Tambah barang</ButtonLink>
      </AdminHeader>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <FilterTabs
          value={list.filter}
          onChange={list.setFilter}
          options={[
            { value: "", label: "Semua" },
            ...Object.entries(productStatuses).map(([value, { label }]) => ({
              value,
              label,
            })),
          ]}
        />
        <SearchBox
          value={list.search}
          onChange={list.setSearch}
          placeholder="Nama atau SKU"
        />
      </div>
      <QueryView query={products}>
        {({ items, total, page, pageSize }) => (
          <>
            <Table
              head={["Barang", "Harga", "Stok siap kirim", "Status"]}
              empty={items.length === 0 && "Tidak ada barang di sini."}
            >
              {items.map((product) => {
                const status = productStatuses[product.status]
                return (
                  <tr key={product.id} className="hover:bg-blush/60">
                    <td>
                      <Link
                        to={`/admin/products/${product.id}`}
                        className="flex items-center gap-4 font-medium hover:text-main-strong"
                      >
                        <Photo
                          image={product.images[0] ?? null}
                          sizes="56px"
                          className="size-14 rounded-lg"
                        />
                        {product.name}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap">
                      {product.maxPrice > product.price && "Mulai "}
                      {formatPrice(product.price)}
                    </td>
                    <td>
                      {product.stock > 0 ? (
                        product.stock
                      ) : (
                        <Badge tone={product.madeToOrder ? "neutral" : "red"}>
                          {product.madeToOrder ? "Sesuai pesanan" : "Habis"}
                        </Badge>
                      )}
                    </td>
                    <td className="space-x-2">
                      <Badge tone={status.tone}>{status.label}</Badge>
                      {product.featured && (
                        <Badge tone="pink">Di beranda</Badge>
                      )}
                    </td>
                  </tr>
                )
              })}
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
