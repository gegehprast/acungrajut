import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link, Navigate, useNavigate } from "react-router"
import { StatusBadge } from "@/components/StatusBadge"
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
import { formatDate, formatPrice, plural } from "@/lib/format"
import { useLogout, useSession, useTitle } from "@/lib/hooks"
import { showError, showToast } from "@/lib/toast"
import { Container, PageHeader } from "./Layout"

export const useAddresses = (enabled: boolean) =>
  useQuery({
    queryKey: ["addresses"],
    queryFn: () => unwrap(api.GET("/api/account/addresses")),
    enabled,
  })

type Address = NonNullable<ReturnType<typeof useAddresses>["data"]>[number]

export function AccountPage() {
  useTitle("Your account")
  const { data } = useSession()
  const logout = useLogout()
  const navigate = useNavigate()
  if (!data) return <Loading className="py-60" />
  if (!data.user) return <Navigate to="/login?next=/account" replace />
  const { user } = data

  return (
    <>
      <PageHeader title={`Hi, ${user.name}`} />
      <Container className="max-w-5xl space-y-14">
        <div className="flex flex-wrap justify-end gap-3">
          {user.role !== "customer" && (
            <ButtonLink to="/admin" size="sm">
              Open admin panel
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
            Sign out
          </Button>
        </div>
        <Orders />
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
      <h2 className={heading}>Orders</h2>
      <QueryView query={orders}>
        {(items) =>
          items.length === 0 ? (
            <p className="text-ink-soft">You haven't ordered anything yet.</p>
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
                      {formatDate(order.createdAt)},{" "}
                      {plural(order.itemCount, "item")}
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

function Addresses() {
  const client = useQueryClient()
  const addresses = useAddresses(true)
  const [editing, setEditing] = useState<Address | "new" | null>(null)
  const refresh = () => client.invalidateQueries({ queryKey: ["addresses"] })

  async function remove(id: string) {
    if (!confirm("Delete this address?")) return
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
      <h2 className={heading}>Addresses</h2>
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
                  {address.isDefault && <Badge tone="pink">Default</Badge>}
                </p>
                <p className="mt-1 text-ink-soft">
                  {address.recipient}, {address.phone}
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
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(address.id)}
                  >
                    Delete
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
        Add an address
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
    <Modal title={address ? "Edit address" : "New address"} onClose={onClose}>
      <Form onSubmit={submit} className="space-y-4">
        {(busy) => (
          <>
            <Input
              label="Name for this address"
              name="label"
              placeholder="Home, office..."
              defaultValue={address?.label}
            />
            <Input
              label="Recipient"
              name="recipient"
              autoComplete="name"
              defaultValue={address?.recipient}
            />
            <Input
              label="Phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              defaultValue={address?.phone}
            />
            <Textarea
              label="Street address"
              name="line"
              rows={2}
              autoComplete="street-address"
              defaultValue={address?.line}
            />
            <div className="grid grid-cols-2 gap-4">
              <Input label="City" name="city" defaultValue={address?.city} />
              <Input
                label="Province"
                name="province"
                defaultValue={address?.province}
              />
            </div>
            <Input
              label="Postal code"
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
              Use by default
            </label>
            <Button type="submit" busy={busy}>
              Save address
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
        <h2 className={heading}>Your details</h2>
        <Form
          className="space-y-5"
          onSubmit={async ({ name = "", phone = "" }) => {
            const updated = await unwrap(
              api.PUT("/api/account/profile", { body: { name, phone } }),
            )
            client.setQueryData(["session"], { user: updated })
            showToast("Your details were saved")
          }}
        >
          {(busy) => (
            <>
              <Input label="Email" value={user.email} disabled readOnly />
              <Input
                label="Name"
                name="name"
                autoComplete="name"
                defaultValue={user.name}
              />
              <Input
                label="Phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                defaultValue={user.phone}
              />
              <Button type="submit" busy={busy}>
                Save details
              </Button>
            </>
          )}
        </Form>
      </div>
      <div>
        <h2 className={heading}>Password</h2>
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
            showToast("Your password was changed")
          }}
        >
          {(busy) => (
            <>
              <Input
                label="Current password"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
              />
              <Input
                label="New password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                hint="At least 8 characters. Other devices are signed out."
              />
              <Button type="submit" busy={busy}>
                Change password
              </Button>
            </>
          )}
        </Form>
      </div>
    </section>
  )
}
