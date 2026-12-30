import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link, Navigate, useNavigate } from "react-router"
import { CustomStatusBadge, StatusBadge } from "@/components/StatusBadge"
import {
  Badge,
  Button,
  ButtonLink,
  Form,
  Input,
  Loading,
  Modal,
  QueryView,
  Textarea,
} from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import { formatDate, formatPrice } from "@/lib/format"
import { useLogout, useSession, useTitle } from "@/lib/hooks"
import { showError, showToast } from "@/lib/toast"
import { formatPhone } from "@/lib/whatsapp"
import { Container, PageHeader } from "./Layout"

export const useAddresses = (enabled: boolean) =>
  useQuery({
    queryKey: ["addresses"],
    queryFn: () => unwrap(api.GET("/api/account/addresses")),
    enabled,
  })

type Address = NonNullable<ReturnType<typeof useAddresses>["data"]>[number]

export function AccountPage() {
  useTitle("Akun Anda")
  const { data } = useSession()
  const logout = useLogout()
  const navigate = useNavigate()
  if (!data) return <Loading className="py-60" />
  if (!data.user) return <Navigate to="/login?next=/account" replace />
  const { user } = data

  return (
    <>
      <PageHeader title={`Halo, ${user.name}`} />
      <Container className="max-w-5xl space-y-14">
        <div className="flex flex-wrap justify-end gap-3">
          {user.role !== "customer" && (
            <ButtonLink to="/admin" size="sm">
              Buka panel admin
            </ButtonLink>
          )}
          <Button
            variant="secondary"
            size="sm"
            busy={logout.isPending}
            onClick={() =>
              logout.mutate(undefined, { onSuccess: () => navigate("/") })
            }
          >
            Keluar
          </Button>
        </div>
        <Orders />
        <CustomRequests />
        <Addresses />
        <Profile user={user} />
      </Container>
    </>
  )
}

const heading = "mb-5 text-2xl font-semibold"

function Orders() {
  const orders = useQuery({
    queryKey: ["orders"],
    queryFn: () => unwrap(api.GET("/api/orders")),
  })
  return (
    <section>
      <h2 className={heading}>Pesanan</h2>
      <QueryView query={orders}>
        {(items) =>
          items.length === 0 ? (
            <p className="text-ink-soft">Anda belum pernah memesan.</p>
          ) : (
            <ul className="space-y-3">
              {items.map((order) => (
                <li key={order.id}>
                  <Link
                    to={`/orders/${order.number}`}
                    className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border-2 border-secondary px-5 py-4 hover:bg-blush"
                  >
                    <span className="font-semibold">{order.number}</span>
                    <span className="text-ink-soft">
                      {formatDate(order.createdAt)}, {order.itemCount} barang
                    </span>
                    <span className="ml-auto">{formatPrice(order.total)}</span>
                    <StatusBadge status={order.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
    </section>
  )
}

function CustomRequests() {
  const { data } = useQuery({
    queryKey: ["custom-requests"],
    queryFn: () => unwrap(api.GET("/api/custom-requests")),
  })
  if (!data?.length) return null
  return (
    <section>
      <h2 className={heading}>Permintaan custom</h2>
      <ul className="space-y-3">
        {data.map((request) => (
          <li key={request.id}>
            <Link
              to={`/custom/${request.number}`}
              className="flex items-center gap-6 rounded-lg border-2 border-secondary px-5 py-4 hover:bg-blush"
            >
              <span className="whitespace-nowrap font-semibold">
                {request.number}
              </span>
              <span className="min-w-0 flex-1 truncate text-ink-soft max-sm:hidden">
                {request.description}
              </span>
              <span className="ml-auto">
                <CustomStatusBadge status={request.status} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Addresses() {
  const client = useQueryClient()
  const addresses = useAddresses(true)
  const [editing, setEditing] = useState<Address | "new" | null>(null)
  const refresh = () => client.invalidateQueries({ queryKey: ["addresses"] })

  async function remove(id: string) {
    if (!confirm("Hapus alamat ini?")) return
    try {
      await unwrap(
        api.DELETE("/api/account/addresses/{id}", { params: { path: { id } } }),
      )
    } catch (error) {
      showError(error)
    }
    refresh()
  }

  return (
    <section>
      <h2 className={heading}>Alamat</h2>
      <QueryView query={addresses}>
        {(items) => (
          <ul className="grid gap-4 sm:grid-cols-2">
            {items.map((address) => (
              <li
                key={address.id}
                className="rounded-lg border-2 border-secondary px-5 py-4"
              >
                <p className="flex items-center gap-2 font-semibold">
                  {address.label}
                  {address.isDefault && <Badge tone="pink">Utama</Badge>}
                </p>
                <p className="mt-1 text-ink-soft">
                  {address.recipient}, {formatPhone(address.phone)}
                  <br />
                  {address.line}
                  <br />
                  {address.city}, {address.province} {address.postalCode}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setEditing(address)}
                  >
                    Ubah
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(address.id)}
                  >
                    Hapus
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      <Button
        variant="secondary"
        className="mt-5"
        onClick={() => setEditing("new")}
      >
        Tambah alamat
      </Button>
      {editing && (
        <AddressForm
          address={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            refresh()
          }}
        />
      )}
    </section>
  )
}

function AddressForm({
  address,
  onClose,
  onSaved,
}: {
  address: Address | null
  onClose: () => void
  onSaved: () => void
}) {
  async function submit(values: Record<string, string>) {
    const body = {
      label: values.label ?? "",
      recipient: values.recipient ?? "",
      phone: values.phone ?? "",
      line: values.line ?? "",
      city: values.city ?? "",
      province: values.province ?? "",
      postalCode: values.postalCode ?? "",
      isDefault: values.isDefault === "on",
    }
    await unwrap(
      address
        ? api.PUT("/api/account/addresses/{id}", {
            params: { path: { id: address.id } },
            body,
          })
        : api.POST("/api/account/addresses", { body }),
    )
    onSaved()
  }
  return (
    <Modal title={address ? "Ubah alamat" : "Alamat baru"} onClose={onClose}>
      <Form onSubmit={submit} className="space-y-4">
        {(busy) => (
          <>
            <Input
              label="Nama alamat ini"
              name="label"
              placeholder="Rumah, kantor..."
              defaultValue={address?.label}
            />
            <Input
              label="Penerima"
              name="recipient"
              autoComplete="name"
              defaultValue={address?.recipient}
            />
            <Input
              label="Nomor WhatsApp"
              name="phone"
              type="tel"
              autoComplete="tel"
              defaultValue={formatPhone(address?.phone ?? "")}
            />
            <Textarea
              label="Alamat lengkap"
              name="line"
              rows={2}
              autoComplete="street-address"
              defaultValue={address?.line}
            />
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Kota/Kabupaten"
                name="city"
                defaultValue={address?.city}
              />
              <Input
                label="Provinsi"
                name="province"
                defaultValue={address?.province}
              />
            </div>
            <Input
              label="Kode pos"
              name="postalCode"
              inputMode="numeric"
              defaultValue={address?.postalCode}
            />
            <label className="flex items-center gap-2.5">
              <input
                type="checkbox"
                name="isDefault"
                defaultChecked={address?.isDefault}
                className="size-5 accent-main-strong"
              />
              Jadikan alamat utama
            </label>
            <Button type="submit" busy={busy}>
              Simpan alamat
            </Button>
          </>
        )}
      </Form>
    </Modal>
  )
}

function Profile({ user }: { user: Schemas["Me"] }) {
  const client = useQueryClient()
  // A new key empties the password form after it was saved
  const [passwordForm, setPasswordForm] = useState(0)
  return (
    <section className="grid gap-12 md:grid-cols-2">
      <div>
        <h2 className={heading}>Data Anda</h2>
        <Form
          className="space-y-5"
          onSubmit={async ({ name = "", phone = "" }) => {
            const updated = await unwrap(
              api.PUT("/api/account/profile", { body: { name, phone } }),
            )
            client.setQueryData(["session"], { user: updated })
            showToast("Data Anda sudah disimpan")
          }}
        >
          {(busy) => (
            <>
              {user.email && (
                <Input label="Email" value={user.email} disabled readOnly />
              )}
              <Input
                label="Nama"
                name="name"
                autoComplete="name"
                defaultValue={user.name}
              />
              <Input
                label="Nomor WhatsApp"
                name="phone"
                type="tel"
                autoComplete="tel"
                defaultValue={formatPhone(user.phone)}
                hint="Dipakai untuk masuk dan untuk kabar pesanan"
              />
              <Button type="submit" busy={busy}>
                Simpan data
              </Button>
            </>
          )}
        </Form>
      </div>
      <div>
        <h2 className={heading}>Kata sandi</h2>
        <Form
          key={passwordForm}
          className="space-y-5"
          onSubmit={async ({ currentPassword = "", newPassword = "" }) => {
            await unwrap(
              api.POST("/api/account/password", {
                body: { currentPassword, newPassword },
              }),
            )
            setPasswordForm((value) => value + 1)
            showToast("Kata sandi Anda sudah diubah")
          }}
        >
          {(busy) => (
            <>
              <Input
                label="Kata sandi saat ini"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
              />
              <Input
                label="Kata sandi baru"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                hint="Minimal 8 karakter. Perangkat lain akan dikeluarkan."
              />
              <Button type="submit" busy={busy}>
                Ubah kata sandi
              </Button>
            </>
          )}
        </Form>
      </div>
    </section>
  )
}
