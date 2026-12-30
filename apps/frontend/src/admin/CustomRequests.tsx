import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useState } from "react"
import { Link, useParams } from "react-router"
import { Icon } from "@/components/icons"
import { CustomStatusBadge } from "@/components/StatusBadge"
import {
  Button,
  ButtonLink,
  Form,
  Input,
  Modal,
  Pagination,
  QueryView,
  Textarea,
} from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import {
  type CustomStatus,
  customStatusLabels,
  formatDateTime,
  formatPrice,
} from "@/lib/format"
import { showToast } from "@/lib/toast"
import { formatPhone, whatsappLink } from "@/lib/whatsapp"
import { RequestContent } from "@/store/CustomPages"
import {
  AdminHeader,
  Card,
  CustomerMessage,
  FilterTabs,
  SearchBox,
  Table,
  toNumber,
  useListParams,
} from "./parts"

const isStatus = (value: string): value is CustomStatus =>
  value in customStatusLabels

export function CustomRequestsPage() {
  const list = useListParams("status")
  const query = {
    page: list.page,
    ...(list.search && { search: list.search }),
    ...(isStatus(list.filter) && { status: list.filter }),
  }
  const requests = useQuery({
    queryKey: ["admin", "custom", query],
    queryFn: () =>
      unwrap(api.GET("/api/admin/custom-requests", { params: { query } })),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <AdminHeader title="Permintaan custom" />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <FilterTabs
          value={list.filter}
          onChange={list.setFilter}
          options={[
            { value: "", label: "Semua" },
            ...Object.entries(customStatusLabels).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />
        <SearchBox
          value={list.search}
          onChange={list.setSearch}
          placeholder="Nomor, nama, atau isi"
        />
      </div>
      <QueryView query={requests}>
        {({ items, total, page, pageSize }) => (
          <>
            <Table
              head={["Nomor", "Pelanggan", "Permintaan", "Harga", "Status"]}
              empty={items.length === 0 && "Tidak ada permintaan di sini."}
            >
              {items.map((request) => (
                <tr key={request.id} className="hover:bg-blush/60">
                  <td>
                    <Link
                      to={`/admin/custom/${request.number}`}
                      className="whitespace-nowrap font-semibold text-main-strong hover:underline"
                    >
                      {request.number}
                    </Link>
                    <span className="block whitespace-nowrap text-ink-soft text-sm">
                      {formatDateTime(request.createdAt)}
                    </span>
                  </td>
                  <td>
                    {request.name}
                    <span className="block whitespace-nowrap text-ink-soft text-sm">
                      {formatPhone(request.phone)}
                    </span>
                  </td>
                  <td>
                    <span className="line-clamp-2 min-w-48 max-w-md">
                      {request.description}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    {request.total !== null && formatPrice(request.total)}
                  </td>
                  <td>
                    <CustomStatusBadge status={request.status} />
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

export function CustomRequestPage() {
  const { number = "" } = useParams()
  const request = useQuery({
    queryKey: ["admin", "custom", number],
    queryFn: () =>
      unwrap(
        api.GET("/api/admin/custom-requests/{number}", {
          params: { path: { number } },
        }),
      ),
  })
  return (
    <>
      <AdminHeader
        title={number}
        back={{ to: "/admin/custom", label: "Permintaan custom" }}
      >
        {request.data && <CustomStatusBadge status={request.data.status} />}
      </AdminHeader>
      <QueryView query={request}>
        {(data) => <Details request={data} />}
      </QueryView>
    </>
  )
}

function Details({ request }: { request: Schemas["AdminCustomRequest"] }) {
  const [form, setForm] = useState<"quote" | "decline" | null>(null)
  const { status, quote } = request
  const canQuote = ["new", "quoted", "declined"].includes(status)
  const canDecline = ["new", "quoted"].includes(status)

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <Card title="Yang diminta">
          <RequestContent request={request} />
        </Card>
        <Card title="Jawaban kita">
          {quote.length > 0 && (
            <ul className="mb-5 space-y-3">
              {quote.map(({ title, quantity, price, weightGrams }, index) => (
                <li key={index}>
                  <p className="font-semibold text-lg">{title}</p>
                  <p>
                    {quantity} × {formatPrice(price)} ={" "}
                    {formatPrice(price * quantity)}
                    <span className="text-ink-soft">
                      , {weightGrams} g per buah
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )}
          {request.shopNote && (
            <p className="mb-5 whitespace-pre-line">{request.shopNote}</p>
          )}
          <div className="flex flex-wrap gap-3">
            {canQuote && (
              <Button onClick={() => setForm("quote")}>
                {status === "quoted" ? "Ubah penawaran" : "Beri penawaran"}
              </Button>
            )}
            {canDecline && (
              <Button variant="danger" onClick={() => setForm("decline")}>
                Tolak permintaan
              </Button>
            )}
            {request.order && (
              <ButtonLink to={`/admin/orders/${request.order.number}`}>
                Lihat pesanan {request.order.number}
              </ButtonLink>
            )}
            {status === "cancelled" && <p>Dibatalkan oleh pelanggan.</p>}
          </div>
        </Card>
        <Card title="Kabari pelanggan">
          <CustomerMessage
            key={request.customerMessage}
            phone={request.phone}
            text={request.customerMessage}
          />
        </Card>
      </div>

      <Card title="Pelanggan" className="h-fit">
        <p className="font-medium">{request.name}</p>
        <p>
          <a
            href={whatsappLink(request.phone)}
            target="_blank"
            rel="noreferrer"
            className="text-main-strong hover:underline"
          >
            {formatPhone(request.phone)}
          </a>
        </p>
      </Card>

      {form && (
        <AnswerForm
          request={request}
          kind={form}
          onClose={() => setForm(null)}
        />
      )}
    </div>
  )
}

interface Line {
  id: string
  title: string
  quantity: string
  price: string
  weightGrams: string
}

/** The current offer, or one line for everything that was asked for */
function firstLines(request: Schemas["AdminCustomRequest"]): Line[] {
  if (request.quote.length === 0) {
    return [
      {
        id: crypto.randomUUID(),
        title: request.product?.name ?? "",
        quantity: String(request.quantity),
        price: "",
        weightGrams: "",
      },
    ]
  }
  return request.quote.map((item) => ({
    id: crypto.randomUUID(),
    title: item.title,
    quantity: String(item.quantity),
    price: String(item.price),
    weightGrams: String(item.weightGrams),
  }))
}

/** Add a line like the last one, taking one piece from it if it has several */
function withNewLine(lines: Line[]): Line[] {
  const last = lines.at(-1)
  if (!last) return lines
  const quantity = toNumber(last.quantity)
  return [
    ...lines.slice(0, -1),
    { ...last, quantity: quantity > 1 ? String(quantity - 1) : last.quantity },
    { ...last, id: crypto.randomUUID(), quantity: "1" },
  ]
}

function QuoteLines({
  lines,
  requested,
  onChange,
}: {
  lines: Line[]
  /** How many pieces the customer asked for */
  requested: number
  onChange: (lines: Line[]) => void
}) {
  const field = (line: Line, index: number, name: keyof Line) => ({
    name: `items.${index}.${name}`,
    value: line[name],
    onChange: ({ target }: { target: { value: string } }) =>
      onChange(
        lines.map((item) =>
          item.id === line.id ? { ...item, [name]: target.value } : item,
        ),
      ),
  })
  const quantity = lines.reduce((sum, line) => sum + toNumber(line.quantity), 0)
  const total = lines.reduce(
    (sum, line) => sum + toNumber(line.quantity) * toNumber(line.price),
    0,
  )

  return (
    <div>
      <ul className="space-y-4">
        {lines.map((line, index) => (
          <li
            key={line.id}
            className="space-y-4 rounded-lg border-2 border-secondary p-4"
          >
            <Input
              label="Yang akan dibuat"
              placeholder="Topi rajut beruang, biru"
              {...field(line, index, "title")}
            />
            <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-[4.5rem_1fr_1fr]">
              <Input
                label="Jumlah"
                type="number"
                min={1}
                {...field(line, index, "quantity")}
              />
              <Input
                label="Harga per buah"
                type="number"
                min={0}
                step={1000}
                className="max-sm:order-last max-sm:col-span-2"
                {...field(line, index, "price")}
              />
              <Input
                label="Berat (gram)"
                type="number"
                min={0}
                {...field(line, index, "weightGrams")}
              />
            </div>
            {lines.length > 1 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  onChange(lines.filter(({ id }) => id !== line.id))
                }
              >
                Hapus variasi ini
              </Button>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="secondary"
          size="sm"
          disabled={lines.length >= 20}
          onClick={() => onChange(withNewLine(lines))}
        >
          <Icon name="plus" className="size-4" />
          Tambah variasi
        </Button>
        <p>
          Total <strong>{formatPrice(total)}</strong>
        </p>
      </div>
      <p className="mt-2 text-ink-soft text-sm">
        {quantity !== requested &&
          `Pelanggan meminta ${requested} buah, di sini ${quantity}. `}
        Pakai satu baris untuk setiap variasi. Semuanya menjadi satu pesanan.
        Berat per buah dipakai untuk ongkos kirim.
      </p>
    </div>
  )
}

function AnswerForm({
  request,
  kind,
  onClose,
}: {
  request: Schemas["AdminCustomRequest"]
  kind: "quote" | "decline"
  onClose: () => void
}) {
  const client = useQueryClient()
  const params = { path: { number: request.number } }
  const [lines, setLines] = useState(() => firstLines(request))

  async function submit(values: Record<string, string>) {
    const shopNote = values.shopNote ?? ""
    if (kind === "quote") {
      await unwrap(
        api.POST("/api/admin/custom-requests/{number}/quote", {
          params,
          body: {
            items: lines.map((line) => ({
              title: line.title,
              quantity: toNumber(line.quantity),
              price: toNumber(line.price),
              weightGrams: toNumber(line.weightGrams),
            })),
            shopNote,
          },
        }),
      )
      showToast("Penawaran disimpan. Kirim pesannya ke pelanggan.")
    } else {
      await unwrap(
        api.POST("/api/admin/custom-requests/{number}/decline", {
          params,
          body: { shopNote },
        }),
      )
      showToast("Permintaan ditolak. Jangan lupa kabari pelanggan.")
    }
    onClose()
    client.invalidateQueries({ queryKey: ["admin"] })
  }

  return (
    <Modal
      title={kind === "quote" ? "Penawaran" : "Tolak permintaan"}
      onClose={onClose}
    >
      <Form onSubmit={submit} className="space-y-5">
        {(busy) => (
          <>
            {kind === "quote" && (
              <QuoteLines
                lines={lines}
                requested={request.quantity}
                onChange={setLines}
              />
            )}
            <Textarea
              label={kind === "quote" ? "Catatan (opsional)" : "Alasan"}
              name="shopNote"
              rows={4}
              defaultValue={request.shopNote}
              hint={
                kind === "quote"
                  ? "Misalnya bahan dan lama pengerjaan. Ikut ditulis di pesan untuk pelanggan."
                  : "Ikut ditulis di pesan untuk pelanggan"
              }
            />
            <Button
              type="submit"
              busy={busy}
              variant={kind === "quote" ? "primary" : "danger"}
            >
              {kind === "quote" ? "Simpan penawaran" : "Tolak permintaan"}
            </Button>
          </>
        )}
      </Form>
    </Modal>
  )
}
