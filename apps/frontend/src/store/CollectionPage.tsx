import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { Button, Pagination, QueryView } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { plural } from "@/lib/format"
import { useStorefront, useTitle } from "@/lib/hooks"
import { Container, PageHeader } from "./Layout"
import { ProductGrid } from "./ProductCard"

const sorts = {
  newest: "Newest first",
  price_asc: "Price, low to high",
  price_desc: "Price, high to low",
  name: "Name",
}
type Sort = keyof typeof sorts

const isSort = (value: string | null): value is Sort =>
  value !== null && value in sorts

export function CollectionPage() {
  const [params, setParams] = useSearchParams()
  const categories = useStorefront().data?.categories ?? []
  const slug = params.get("category") ?? undefined
  const search = params.get("search") ?? undefined
  const sortParam = params.get("sort")
  const sort = isSort(sortParam) ? sortParam : "newest"
  const inStock = params.get("inStock") === "true"
  const page = Math.max(1, Number(params.get("page")) || 1)
  const category = categories.find((item) => item.slug === slug)
  const title = category?.name ?? "Collection"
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
      <PageHeader title={title}>{category?.description}</PageHeader>
      <Container>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
          <div className="flex flex-wrap gap-2">
            {[{ slug: null, name: "All" }, ...categories].map((item) => {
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
              In stock only
            </label>
            <select
              aria-label="Sort by"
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
            Results for “{search}”{" "}
            <button
              type="button"
              onClick={() => setParam("search", null)}
              className="ml-2 font-medium text-main-strong underline underline-offset-4"
            >
              Clear search
            </button>
          </p>
        )}

        <QueryView query={products}>
          {({ items, total, pageSize }) =>
            items.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-xl">No bags match these filters.</p>
                <Button className="mt-5" onClick={() => setParams({})}>
                  Show all bags
                </Button>
              </div>
            ) : (
              <div className={products.isPlaceholderData ? "opacity-60" : ""}>
                <p className="mb-5 text-ink-soft">{plural(total, "bag")}</p>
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
