import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Form, Input, QueryView, Textarea } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { showToast } from "@/lib/toast"
import { formatPhone } from "@/lib/whatsapp"
import { AdminHeader, Card, toNumber } from "./parts"

const useSettings = () =>
  useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () => unwrap(api.GET("/api/admin/settings")),
    refetchOnWindowFocus: false,
  })

type Settings = NonNullable<ReturnType<typeof useSettings>["data"]>

export function SettingsPage() {
  const settings = useSettings()
  return (
    <>
      <AdminHeader title="Pengaturan" />
      <QueryView query={settings}>
        {(data) => <SettingsForm data={data} />}
      </QueryView>
    </>
  )
}

function SettingsForm({ data }: { data: Settings }) {
  const client = useQueryClient()
  const { settings } = data
  const [accounts, setAccounts] = useState(data.bankAccounts)

  async function submit(values: Record<string, string>) {
    const text = (name: string) => values[name] ?? ""
    await unwrap(
      api.PUT("/api/admin/settings", {
        body: {
          settings: {
            storeName: text("settings.storeName"),
            heroTitle: text("settings.heroTitle"),
            heroText: text("settings.heroText"),
            metaDescription: text("settings.metaDescription"),
            whatsapp: text("settings.whatsapp"),
            instagram: text("settings.instagram"),
            address: text("settings.address"),
            openingHours: text("settings.openingHours"),
            lowStockThreshold: toNumber(values["settings.lowStockThreshold"]),
          },
          bankAccounts: accounts.map((_, index) => ({
            bank: text(`bankAccounts.${index}.bank`),
            number: text(`bankAccounts.${index}.number`),
            holder: text(`bankAccounts.${index}.holder`),
          })),
        },
      }),
    )
    client.invalidateQueries({ queryKey: ["admin"] })
    client.invalidateQueries({ queryKey: ["storefront"] })
    showToast("Pengaturan sudah disimpan")
  }

  // Field names equal the API's error paths, so messages find their field
  return (
    <Form onSubmit={submit} className="max-w-3xl space-y-6">
      {(busy) => (
        <>
          <Card title="Toko" className="space-y-5">
            <Input
              label="Nama"
              name="settings.storeName"
              defaultValue={settings.storeName}
            />
            <Input
              label="Judul di beranda"
              name="settings.heroTitle"
              defaultValue={settings.heroTitle}
            />
            <Textarea
              label="Teks di beranda"
              name="settings.heroText"
              rows={2}
              defaultValue={settings.heroText}
            />
            <Textarea
              label="Deskripsi singkat"
              name="settings.metaDescription"
              rows={2}
              defaultValue={settings.metaDescription}
              hint="Dipakai di kaki halaman, hasil pencarian, dan saat tautan dibagikan"
            />
            <Input
              label="Peringatan stok menipis"
              name="settings.lowStockThreshold"
              type="number"
              min={0}
              defaultValue={settings.lowStockThreshold}
              hint="Barang dengan stok sebanyak ini atau kurang tampil di dasbor"
            />
          </Card>

          <Card title="Kontak" className="space-y-5">
            <Input
              label="WhatsApp"
              name="settings.whatsapp"
              type="tel"
              placeholder="0812..."
              defaultValue={formatPhone(settings.whatsapp)}
              hint="Pelanggan mengirim pesanan, permintaan, dan pertanyaan ke nomor ini"
            />
            <Input
              label="Instagram"
              name="settings.instagram"
              placeholder="acungrajut"
              defaultValue={settings.instagram}
            />
            <Textarea
              label="Alamat"
              name="settings.address"
              rows={3}
              defaultValue={settings.address}
              hint="Tampil di halaman Kontak dengan tautan ke Google Maps"
            />
            <Textarea
              label="Jam buka"
              name="settings.openingHours"
              rows={2}
              placeholder="Senin sampai Sabtu, 09.00 sampai 17.00"
              defaultValue={settings.openingHours}
              hint="Kapan Anda membalas chat atau menerima kunjungan"
            />
          </Card>

          <Card title="Rekening bank">
            <p className="-mt-2 mb-4 text-ink-soft">
              Pelanggan mentransfer pembayaran ke salah satu rekening ini.
            </p>
            <ul className="space-y-4">
              {accounts.map((account, index) => (
                <li
                  key={account.id}
                  className="grid items-end gap-3 sm:grid-cols-[1fr_1.3fr_1.5fr_auto]"
                >
                  <Input
                    label="Bank"
                    name={`bankAccounts.${index}.bank`}
                    defaultValue={account.bank}
                  />
                  <Input
                    label="Nomor rekening"
                    name={`bankAccounts.${index}.number`}
                    defaultValue={account.number}
                  />
                  <Input
                    label="Atas nama"
                    name={`bankAccounts.${index}.holder`}
                    defaultValue={account.holder}
                  />
                  <Button
                    variant="ghost"
                    onClick={() =>
                      setAccounts(
                        accounts.filter(({ id }) => id !== account.id),
                      )
                    }
                  >
                    Hapus
                  </Button>
                </li>
              ))}
            </ul>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() =>
                setAccounts([
                  ...accounts,
                  {
                    id: crypto.randomUUID(),
                    bank: "",
                    number: "",
                    holder: "",
                  },
                ])
              }
            >
              Tambah rekening
            </Button>
          </Card>

          <Button type="submit" size="lg" busy={busy}>
            Simpan pengaturan
          </Button>
        </>
      )}
    </Form>
  )
}
