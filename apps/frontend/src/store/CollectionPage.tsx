import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { Button, ButtonLink, Pagination, QueryView } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { useStorefront, useTitle } from "@/lib/hooks"
import { Container, PageHeader } from "./Layout"
import { ProductGrid } from "./ProductCard"

const sorts = {
  newest: "Terbaru",
  price_asc: "Harga terendah",
  price_desc: "Harga tertinggi",
  name: "Nama",
}
type Sort = keyof typeof sorts

const isSort = (value: string | null): value is Sort =>
  value !== null && value in sorts

export function CollectionPage() {
  const [params, setParams] = useSearchParams()
  const allCategories = useStorefront().data?.categories ?? []
  const categories = allCategories.filter((item) => item.productCount > 0)
  const slug = params.get("category") ?? undefined
  const search = params.get("search") ?? undefined
  const sortParam = params.get("sort")
  const sort = isSort(sortParam) ? sortParam : "newest"
  const inStock = params.get("inStock") === "true"
  const page = Math.max(1, Number(params.get("page")) || 1)
  const category = allCategories.find((item) => item.slug === slug)
  const title = category?.name ?? "Koleksi"
  useTitle(title)

  const query = {
    page,
    pageSize: 12,
    sort,
    ...(slug && { category: slug }),
    ...(search && { search }),
    ...(inStock && { inStock: "true" }),
  }
  const products = useQuery({
    queryKey: ["products", query],
    queryFn: () => unwrap(api.GET("/api/products", { params: { query } })),
    placeholderData: keepPreviousData,
  })

  /** Change one filter; everything but paging starts again at page 1 */
  function setParam(name: string, value: string | null) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    if (name !== "page") next.delete("page")
    setParams(next, { preventScrollReset: name !== "page" })
  }

  return (
    <>
      <PageHeader title={title}>
        {category?.description ||
          "Kumpulan karya yang pernah kami buat. Pesan apa adanya, minta penyesuaian, atau buat yang baru."}
      </PageHeader>
      <Container>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
          <div className="flex flex-wrap gap-2">
            {[{ slug: null, name: "Semua" }, ...categories].map((item) => {
              const active = (slug ?? null) === item.slug
              return (
                <button
                  key={item.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setParam("category", item.slug)}
                  className={`rounded-full border-2 px-4 py-1.5 font-medium ${active ? "border-main-strong bg-main-strong text-white" : "border-secondary hover:bg-blush"}`}
                >
                  {item.name}
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(event) =>
                  setParam("inStock", event.target.checked ? "true" : null)
                }
                className="size-5 accent-main-strong"
              />
              Siap kirim
            </label>
            <select
              aria-label="Urutkan"
              value={sort}
              onChange={(event) => setParam("sort", event.target.value)}
              className="rounded-lg border-2 border-secondary bg-white px-3 py-2"
            >
              {Object.entries(sorts).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {search && (
          <p className="mb-6 text-lg">
            Hasil untuk “{search}”{" "}
            <button
              type="button"
              onClick={() => setParam("search", null)}
              className="ml-2 font-medium text-main-strong underline underline-offset-4"
            >
              Hapus pencarian
            </button>
          </p>
        )}

        <QueryView query={products}>
          {({ items, total, pageSize }) =>
            items.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-xl">Tidak ada barang yang cocok.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Button variant="secondary" onClick={() => setParams({})}>
                    Tampilkan semua
                  </Button>
                  <ButtonLink to="/custom">Pesan custom</ButtonLink>
                </div>
              </div>
            ) : (
              <div className={products.isPlaceholderData ? "opacity-60" : ""}>
                <p className="mb-5 text-ink-soft">{total} barang</p>
                <ProductGrid products={items} />
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  total={total}
                  onChange={(value) => setParam("page", String(value))}
                />
              </div>
            )
          }
        </QueryView>
      </Container>
    </>
  )
}
