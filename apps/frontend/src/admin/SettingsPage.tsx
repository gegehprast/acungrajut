import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Form, Input, QueryView, Textarea } from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { showToast } from "@/lib/toast"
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
      <AdminHeader title="Settings" />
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
            email: text("settings.email"),
            whatsapp: text("settings.whatsapp"),
            instagram: text("settings.instagram"),
            address: text("settings.address"),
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
    showToast("The settings were saved")
  }

  // Field names equal the API's error paths, so messages find their field
  return (
    <Form onSubmit={submit} className="max-w-3xl space-y-6">
      {(busy) => (
        <>
          <Card title="Shop" className="space-y-5">
            <Input
              label="Name"
              name="settings.storeName"
              defaultValue={settings.storeName}
            />
            <Input
              label="Home page headline"
              name="settings.heroTitle"
              defaultValue={settings.heroTitle}
            />
            <Textarea
              label="Home page text"
              name="settings.heroText"
              rows={2}
              defaultValue={settings.heroText}
            />
            <Textarea
              label="Short description"
              name="settings.metaDescription"
              rows={2}
              defaultValue={settings.metaDescription}
              hint="Used in the footer, in search results and when sharing links"
            />
            <Input
              label="Low stock warning"
              name="settings.lowStockThreshold"
              type="number"
              min={0}
              defaultValue={settings.lowStockThreshold}
              hint="Products with this many pieces or fewer show on the dashboard"
            />
          </Card>

          <Card title="Contact" className="space-y-5">
            <Input
              label="Email"
              name="settings.email"
              type="email"
              defaultValue={settings.email}
              hint="Shown in the shop. New orders are announced here too."
            />
            <Input
              label="WhatsApp"
              name="settings.whatsapp"
              type="tel"
              placeholder="62812..."
              defaultValue={settings.whatsapp}
              hint="With country code"
            />
            <Input
              label="Instagram"
              name="settings.instagram"
              placeholder="acungrajut"
              defaultValue={settings.instagram}
            />
            <Textarea
              label="Address"
              name="settings.address"
              rows={3}
              defaultValue={settings.address}
            />
          </Card>

          <Card title="Bank accounts">
            <p className="-mt-2 mb-4 text-ink-soft">
              Customers transfer their payment to one of these.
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
                    label="Account number"
                    name={`bankAccounts.${index}.number`}
                    defaultValue={account.number}
                  />
                  <Input
                    label="Account holder"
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
                    Remove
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
              Add a bank account
            </Button>
          </Card>

          <Button type="submit" size="lg" busy={busy}>
            Save settings
          </Button>
        </>
      )}
    </Form>
  )
}
