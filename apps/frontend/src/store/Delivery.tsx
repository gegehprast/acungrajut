import { type ReactNode, useState } from "react"
import { Link } from "react-router"
import { Alert, Input, Select, Textarea } from "@/components/ui"
import type { Schemas } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { useSession } from "@/lib/hooks"
import { formatPhone } from "@/lib/whatsapp"
import { useAddresses } from "./AccountPage"

/** Checkout fields shared by the cart and by accepted custom quotes */

/** The fields are filled in only once, so wait for what is known */
export function useDeliveryReady(): boolean {
  const session = useSession()
  const user = session.data?.user
  const addresses = useAddresses(Boolean(user))
  return Boolean(session.data && (!user || addresses.data))
}

export const deliveryValues = (values: Record<string, string>) => ({
  recipient: values.recipient ?? "",
  phone: values.phone ?? "",
  addressLine: values.addressLine ?? "",
  city: values.city ?? "",
  province: values.province ?? "",
  postalCode: values.postalCode ?? "",
  note: values.note ?? "",
})

/** Sets the steps of the form apart with lines */
export function DeliverySteps({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y-2 divide-secondary/60 *:py-10 *:first:pt-0 *:last:pb-0">
      {children}
    </div>
  )
}

export function DeliveryFields({
  next,
  defaults,
}: {
  /** Where to return to after signing in */
  next: string
  defaults?: { name: string; phone: string }
}) {
  const user = useSession().data?.user
  const addresses = useAddresses(Boolean(user)).data ?? []
  const [addressId, setAddressId] = useState(addresses[0]?.id ?? "")
  const address = addresses.find(({ id }) => id === addressId)

  return (
    <section>
      <h2 className="mb-4 font-semibold text-2xl">Alamat pengiriman</h2>
      {!user && (
        <p className="mb-4 text-ink-soft">
          Punya akun?{" "}
          <Link
            to={`/login?next=${encodeURIComponent(next)}`}
            className="font-medium text-main-strong underline underline-offset-4"
          >
            Masuk
          </Link>{" "}
          untuk memakai alamat tersimpan.
        </p>
      )}
      {addresses.length > 0 && (
        <Select
          label="Alamat tersimpan"
          value={addressId}
          onChange={(event) => setAddressId(event.target.value)}
          className="mb-5"
        >
          {addresses.map(({ id, label, line }) => (
            <option key={id} value={id}>
              {label}: {line}
            </option>
          ))}
          <option value="">Alamat lain</option>
        </Select>
      )}
      {/* The key refills the fields for another address */}
      <div key={addressId} className="grid gap-5 sm:grid-cols-2">
        <Input
          label="Nama lengkap"
          name="recipient"
          autoComplete="name"
          defaultValue={address?.recipient ?? defaults?.name ?? user?.name}
        />
        <Input
          label="Nomor WhatsApp"
          name="phone"
          type="tel"
          autoComplete="tel"
          defaultValue={formatPhone(
            address?.phone ?? defaults?.phone ?? user?.phone ?? "",
          )}
          hint="Kabar tentang pesanan kami kirim ke sini"
        />
        <Textarea
          label="Alamat lengkap"
          name="addressLine"
          rows={2}
          autoComplete="street-address"
          placeholder="Jalan, nomor, RT/RW, kelurahan, kecamatan"
          defaultValue={address?.line}
          className="sm:col-span-2"
        />
        <Input
          label="Kota/Kabupaten"
          name="city"
          autoComplete="address-level2"
          defaultValue={address?.city}
        />
        <Input
          label="Provinsi"
          name="province"
          autoComplete="address-level1"
          defaultValue={address?.province}
        />
        <Input
          label="Kode pos"
          name="postalCode"
          inputMode="numeric"
          autoComplete="postal-code"
          defaultValue={address?.postalCode}
        />
      </div>
    </section>
  )
}

export function ShippingOptions({
  options,
  selected,
  onSelect,
}: {
  options: Schemas["ShippingOption"][]
  selected: string | null
  onSelect: (id: string) => void
}) {
  return (
    // Not a fieldset: its legend would sit on the line between the steps
    <div role="radiogroup" aria-labelledby="shipping-title">
      <h2 id="shipping-title" className="mb-4 font-semibold text-2xl">
        Pengiriman
      </h2>
      {options.length === 0 && (
        <Alert>
          Saat ini belum ada pengiriman yang tersedia. Silakan hubungi kami.
        </Alert>
      )}
      <div className="space-y-3">
        {options.map((option) => (
          <label
            key={option.id}
            className="flex cursor-pointer items-center gap-4 rounded-lg border-2 border-secondary px-4 py-3 has-checked:border-main-strong has-checked:bg-blush"
          >
            <input
              type="radio"
              name="shipping"
              className="size-5 accent-main-strong"
              checked={option.id === selected}
              onChange={() => onSelect(option.id)}
            />
            <span className="flex-1">
              <span className="block font-medium">{option.name}</span>
              <span className="text-ink-soft">{option.description}</span>
            </span>
            <span className="font-medium">{formatPrice(option.cost)}</span>
          </label>
        ))}
      </div>
    </div>
  )
}
