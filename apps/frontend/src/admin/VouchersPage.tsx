import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  Badge,
  Button,
  Form,
  Input,
  Modal,
  QueryView,
  Select,
} from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import { formatDate, formatPrice } from "@/lib/format"
import { showToast } from "@/lib/toast"
import {
  AdminHeader,
  DeleteButton,
  Table,
  toNumber,
  toOptionalNumber,
} from "./parts"

type Voucher = Schemas["Voucher"]

const types: Record<Voucher["type"], string> = {
  percent: "Potongan persen",
  fixed: "Potongan rupiah",
  free_shipping: "Gratis ongkir",
}

function describe({ type, value, maxDiscount }: Voucher): string {
  if (type === "free_shipping") return "Gratis ongkir"
  if (type === "fixed") return `Potongan ${formatPrice(value)}`
  return `Potongan ${value}%${maxDiscount ? `, maksimal ${formatPrice(maxDiscount)}` : ""}`
}

function state(voucher: Voucher): {
  label: string
  tone: "green" | "neutral" | "amber"
} {
  const now = Date.now()
  if (!voucher.active) return { label: "Nonaktif", tone: "neutral" }
  if (voucher.endsAt && Date.parse(voucher.endsAt) <= now) {
    return { label: "Berakhir", tone: "neutral" }
  }
  if (voucher.usageLimit && voucher.usedCount >= voucher.usageLimit) {
    return { label: "Habis terpakai", tone: "neutral" }
  }
  if (voucher.startsAt && Date.parse(voucher.startsAt) > now) {
    return { label: "Terjadwal", tone: "amber" }
  }
  return { label: "Aktif", tone: "green" }
}

export function VouchersPage() {
  const client = useQueryClient()
  const [editing, setEditing] = useState<Voucher | "new" | null>(null)
  const vouchers = useQuery({
    queryKey: ["admin", "vouchers"],
    queryFn: () => unwrap(api.GET("/api/admin/vouchers")),
  })
  const refresh = () =>
    client.invalidateQueries({ queryKey: ["admin", "vouchers"] })

  return (
    <>
      <AdminHeader title="Voucher">
        <Button onClick={() => setEditing("new")}>Tambah voucher</Button>
      </AdminHeader>
      <QueryView query={vouchers}>
        {(items) => (
          <Table
            head={[
              "Kode",
              "Potongan",
              "Belanja minimal",
              "Terpakai",
              "Berakhir",
              "",
              " ",
            ]}
            empty={items.length === 0 && "Belum ada voucher."}
          >
            {items.map((voucher) => {
              const { label, tone } = state(voucher)
              return (
                <tr key={voucher.id}>
                  <td className="font-semibold">{voucher.code}</td>
                  <td>{describe(voucher)}</td>
                  <td>
                    {voucher.minSubtotal > 0
                      ? formatPrice(voucher.minSubtotal)
                      : "Tidak ada"}
                  </td>
                  <td>
                    {voucher.usedCount}
                    {voucher.usageLimit && ` dari ${voucher.usageLimit}`}
                  </td>
                  <td className="whitespace-nowrap">
                    {voucher.endsAt ? formatDate(voucher.endsAt) : "Tidak ada"}
                  </td>
                  <td>
                    <Badge tone={tone}>{label}</Badge>
                  </td>
                  <td>
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setEditing(voucher)}
                      >
                        Ubah
                      </Button>
                      <DeleteButton
                        what={`voucher ${voucher.code}`}
                        onDelete={async () => {
                          await unwrap(
                            api.DELETE("/api/admin/vouchers/{id}", {
                              params: { path: { id: voucher.id } },
                            }),
                          )
                          await refresh()
                        }}
                      />
                    </div>
                  </td>
                </tr>
              )
            })}
          </Table>
        )}
      </QueryView>
      {editing && (
        <VoucherForm
          voucher={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
    </>
  )
}

/** ISO timestamp to the local time that a datetime-local input expects */
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return ""
  const date = new Date(iso)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

const fromLocalInput = (value: string | undefined) =>
  value ? new Date(value).toISOString() : null

function VoucherForm({
  voucher,
  onClose,
  onSaved,
}: {
  voucher: Voucher | null
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const [type, setType] = useState<Voucher["type"]>(voucher?.type ?? "percent")

  async function submit(values: Record<string, string>) {
    const body = {
      code: values.code ?? "",
      type,
      value: toNumber(values.value),
      minSubtotal: toNumber(values.minSubtotal),
      maxDiscount: toOptionalNumber(values.maxDiscount),
      usageLimit: toOptionalNumber(values.usageLimit),
      startsAt: fromLocalInput(values.startsAt),
      endsAt: fromLocalInput(values.endsAt),
      active: values.active === "on",
    }
    await unwrap(
      voucher
        ? api.PUT("/api/admin/vouchers/{id}", {
            params: { path: { id: voucher.id } },
            body,
          })
        : api.POST("/api/admin/vouchers", { body }),
    )
    await onSaved()
    showToast("Voucher sudah disimpan")
    onClose()
  }

  return (
    <Modal title={voucher ? "Ubah voucher" : "Voucher baru"} onClose={onClose}>
      <Form onSubmit={submit} className="space-y-5">
        {(busy) => (
          <>
            <Input
              label="Kode"
              name="code"
              defaultValue={voucher?.code}
              hint="Diisi pelanggan saat checkout"
            />
            <div className="grid grid-cols-2 gap-4">
              <Select
                label="Jenis"
                value={type}
                onChange={({ target }) =>
                  setType(target.value as Voucher["type"])
                }
              >
                {Object.entries(types).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
              {type !== "free_shipping" && (
                <Input
                  label={type === "percent" ? "Persen" : "Jumlah rupiah"}
                  name="value"
                  type="number"
                  min={0}
                  defaultValue={voucher?.value}
                />
              )}
              {type === "percent" && (
                <Input
                  label="Potongan maksimal"
                  name="maxDiscount"
                  type="number"
                  min={0}
                  defaultValue={voucher?.maxDiscount ?? ""}
                  hint="Opsional"
                />
              )}
              <Input
                label="Belanja minimal"
                name="minSubtotal"
                type="number"
                min={0}
                defaultValue={voucher?.minSubtotal ?? 0}
              />
              <Input
                label="Batas pemakaian"
                name="usageLimit"
                type="number"
                min={1}
                defaultValue={voucher?.usageLimit ?? ""}
                hint="Kosongkan kalau tanpa batas"
              />
            </div>
            <Input
              label="Mulai"
              name="startsAt"
              type="datetime-local"
              defaultValue={toLocalInput(voucher?.startsAt)}
              hint="Opsional"
            />
            <Input
              label="Berakhir"
              name="endsAt"
              type="datetime-local"
              defaultValue={toLocalInput(voucher?.endsAt)}
              hint="Opsional"
            />
            <label className="flex items-center gap-2.5">
              <input
                type="checkbox"
                name="active"
                defaultChecked={voucher?.active ?? true}
                className="size-5 accent-main-strong"
              />
              Bisa dipakai
            </label>
            <Button type="submit" busy={busy}>
              Simpan voucher
            </Button>
          </>
        )}
      </Form>
    </Modal>
  )
}
