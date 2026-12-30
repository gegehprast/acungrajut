import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useState } from "react"
import { Link, useParams } from "react-router"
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
import { RequestContent } from "@/store/CustomPages"
import {
  AdminHeader,
  Card,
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
                  <td>{request.name}</td>
                  <td>
                    <span className="line-clamp-2 min-w-48 max-w-md">
                      {request.description}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    {request.price !== null &&
                      formatPrice(request.price * request.quantity)}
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
        api.GET("/api/custom-requests/{number}", {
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

/** 0812... to 62812..., as wa.me wants it */
const whatsappNumber = (phone: string) =>
  phone.replace(/\D/g, "").replace(/^0/, "62")

function Details({ request }: { request: Schemas["CustomRequest"] }) {
  const [form, setForm] = useState<"quote" | "decline" | null>(null)
  const { status, price } = request
  const canQuote = ["new", "quoted", "declined"].includes(status)
  const canDecline = ["new", "quoted"].includes(status)

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <Card title="Yang diminta">
          <RequestContent request={request} />
        </Card>
        <Card title="Jawaban kita">
          {price !== null && (
            <div className="mb-5">
              <p className="font-semibold text-lg">{request.title}</p>
              <p>
                {request.quantity} × {formatPrice(price)} ={" "}
                {formatPrice(price * request.quantity)}
              </p>
              <p className="text-ink-soft">{request.weightGrams} g per buah</p>
            </div>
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
      </div>

      <Card title="Pelanggan" className="h-fit">
        <p className="font-medium">{request.name}</p>
        <p>
          <a
            href={`mailto:${request.email}`}
            className="text-main-strong hover:underline"
          >
            {request.email}
          </a>
        </p>
        <p>
          <a
            href={`https://wa.me/${whatsappNumber(request.phone)}`}
            target="_blank"
            rel="noreferrer"
            className="text-main-strong hover:underline"
          >
            WhatsApp {request.phone}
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

function AnswerForm({
  request,
  kind,
  onClose,
}: {
  request: Schemas["CustomRequest"]
  kind: "quote" | "decline"
  onClose: () => void
}) {
  const client = useQueryClient()
  const params = { path: { number: request.number } }

  async function submit(values: Record<string, string>) {
    const shopNote = values.shopNote ?? ""
    if (kind === "quote") {
      await unwrap(
        api.POST("/api/admin/custom-requests/{number}/quote", {
          params,
          body: {
            title: values.title ?? "",
            price: toNumber(values.price),
            weightGrams: toNumber(values.weightGrams),
            shopNote,
          },
        }),
      )
      showToast("Penawaran sudah dikirim")
    } else {
      await unwrap(
        api.POST("/api/admin/custom-requests/{number}/decline", {
          params,
          body: { shopNote },
        }),
      )
      showToast("Permintaan sudah ditolak")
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
              <>
                <Input
                  label="Yang akan dibuat"
                  name="title"
                  placeholder="Topi rajut beruang, biru"
                  defaultValue={request.title}
                />
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Harga per buah"
                    name="price"
                    type="number"
                    min={0}
                    step={1000}
                    defaultValue={request.price ?? ""}
                    hint={
                      request.quantity > 1 && `Diminta ${request.quantity} buah`
                    }
                  />
                  <Input
                    label="Berat per buah (gram)"
                    name="weightGrams"
                    type="number"
                    min={0}
                    defaultValue={request.weightGrams || ""}
                    hint="Untuk ongkos kirim"
                  />
                </div>
              </>
            )}
            <Textarea
              label={kind === "quote" ? "Catatan (opsional)" : "Alasan"}
              name="shopNote"
              rows={4}
              defaultValue={request.shopNote}
              hint={
                kind === "quote"
                  ? "Misalnya bahan dan lama pengerjaan. Dikirim ke pelanggan lewat email."
                  : "Dikirim ke pelanggan lewat email"
              }
            />
            <Button
              type="submit"
              busy={busy}
              variant={kind === "quote" ? "primary" : "danger"}
            >
              {kind === "quote" ? "Kirim penawaran" : "Tolak permintaan"}
            </Button>
          </>
        )}
      </Form>
    </Modal>
  )
}
