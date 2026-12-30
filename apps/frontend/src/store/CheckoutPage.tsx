import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useState } from "react"
import { Link, useNavigate } from "react-router"
import {
  Alert,
  Button,
  ButtonLink,
  Form,
  Input,
  Loading,
  Photo,
  QueryView,
  Select,
  Textarea,
} from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { useSession, useTitle } from "@/lib/hooks"
import { useAddresses } from "./AccountPage"
import { Container, PageHeader } from "./Layout"
import { OrderTotals } from "./OrderTotals"

export function CheckoutPage() {
  useTitle("Checkout")
  const session = useSession()
  const user = session.data?.user
  const addresses = useAddresses(Boolean(user))
  const ready = session.data && (!user || addresses.data)

  return (
    <>
      <PageHeader title="Checkout" />
      <Container className="max-w-6xl">
        {ready ? <Checkout /> : <Loading />}
      </Container>
    </>
  )
}

function Checkout() {
  const navigate = useNavigate()
  const client = useQueryClient()
  const user = useSession().data?.user
  const addresses = useAddresses(Boolean(user)).data ?? []

  const [addressId, setAddressId] = useState(addresses[0]?.id ?? "")
  const [shippingMethodId, setShippingMethodId] = useState<string>()
  const [voucherInput, setVoucherInput] = useState("")
  const [voucherCode, setVoucherCode] = useState("")

  const address = addresses.find(({ id }) => id === addressId)
  const body = {
    ...(shippingMethodId && { shippingMethodId }),
    ...(voucherCode && { voucherCode }),
  }
  const quote = useQuery({
    queryKey: ["quote", body],
    queryFn: () => unwrap(api.POST("/api/checkout/quote", { body })),
    placeholderData: keepPreviousData,
    // Prices and stock should be current here
    staleTime: 0,
  })

  return (
    <QueryView query={quote}>
      {(data) => {
        if (data.cart.items.length === 0) {
          return (
            <div className="py-10 text-center">
              <p className="text-xl">Your cart is empty.</p>
              <ButtonLink to="/collection" size="lg" className="mt-6">
                See the collection
              </ButtonLink>
            </div>
          )
        }

        async function submit(values: Record<string, string>) {
          try {
            const order = await unwrap(
              api.POST("/api/checkout", {
                body: {
                  email: values.email ?? "",
                  recipient: values.recipient ?? "",
                  phone: values.phone ?? "",
                  addressLine: values.addressLine ?? "",
                  city: values.city ?? "",
                  province: values.province ?? "",
                  postalCode: values.postalCode ?? "",
                  note: values.note ?? "",
                  shippingMethodId: data.shippingMethodId ?? "",
                  expectedTotal: data.total,
                  ...(voucherCode && !data.voucherError && { voucherCode }),
                },
              }),
            )
            client.invalidateQueries({ queryKey: ["cart"] })
            client.invalidateQueries({ queryKey: ["orders"] })
            navigate(`/orders/${order.number}?key=${order.accessKey}`, {
              replace: true,
            })
          } catch (error) {
            // Prices or stock may have changed: show the current ones
            quote.refetch()
            throw error
          }
        }

        return (
          <Form onSubmit={submit}>
            {(busy) => (
              <div className="grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-16">
                <div className="space-y-10">
                  <section>
                    <h2 className="mb-4 font-semibold text-2xl">Contact</h2>
                    {!user && (
                      <p className="mb-4 text-ink-soft">
                        Have an account?{" "}
                        <Link
                          to="/login?next=/checkout"
                          className="font-medium text-main-strong underline underline-offset-4"
                        >
                          Sign in
                        </Link>{" "}
                        to use your saved addresses.
                      </p>
                    )}
                    <Input
                      label="Email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      defaultValue={user?.email}
                      hint="We send your order updates here"
                    />
                  </section>

                  <section>
                    <h2 className="mb-4 font-semibold text-2xl">
                      Delivery address
                    </h2>
                    {addresses.length > 0 && (
                      <Select
                        label="Saved address"
                        value={addressId}
                        onChange={(event) => setAddressId(event.target.value)}
                        className="mb-5"
                      >
                        {addresses.map(({ id, label, line }) => (
                          <option key={id} value={id}>
                            {label}: {line}
                          </option>
                        ))}
                        <option value="">Another address</option>
                      </Select>
                    )}
                    {/* The key refills the fields for another address */}
                    <div key={addressId} className="grid gap-5 sm:grid-cols-2">
                      <Input
                        label="Full name"
                        name="recipient"
                        autoComplete="name"
                        defaultValue={address?.recipient ?? user?.name}
                      />
                      <Input
                        label="Phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        defaultValue={address?.phone ?? user?.phone}
                      />
                      <Textarea
                        label="Street address"
                        name="addressLine"
                        rows={2}
                        autoComplete="street-address"
                        placeholder="Street, number, RT/RW, district"
                        defaultValue={address?.line}
                        className="sm:col-span-2"
                      />
                      <Input
                        label="City"
                        name="city"
                        autoComplete="address-level2"
                        defaultValue={address?.city}
                      />
                      <Input
                        label="Province"
                        name="province"
                        autoComplete="address-level1"
                        defaultValue={address?.province}
                      />
                      <Input
                        label="Postal code"
                        name="postalCode"
                        inputMode="numeric"
                        autoComplete="postal-code"
                        defaultValue={address?.postalCode}
                      />
                    </div>
                  </section>

                  <fieldset>
                    <legend className="mb-4 font-semibold text-2xl">
                      Shipping
                    </legend>
                    {data.shippingOptions.length === 0 && (
                      <Alert>
                        No shipping is available right now. Please contact us.
                      </Alert>
                    )}
                    <div className="space-y-3">
                      {data.shippingOptions.map((option) => (
                        <label
                          key={option.id}
                          className="flex cursor-pointer items-center gap-4 rounded-lg border-2 border-secondary px-4 py-3 has-checked:border-main-strong has-checked:bg-blush"
                        >
                          <input
                            type="radio"
                            name="shipping"
                            className="size-5 accent-main-strong"
                            checked={option.id === data.shippingMethodId}
                            onChange={() => setShippingMethodId(option.id)}
                          />
                          <span className="flex-1">
                            <span className="block font-medium">
                              {option.name}
                            </span>
                            <span className="text-ink-soft">
                              {option.description}
                            </span>
                          </span>
                          <span className="font-medium">
                            {formatPrice(option.cost)}
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <Textarea
                    label="Note for us (optional)"
                    name="note"
                    rows={2}
                  />
                </div>

                <aside className="h-fit rounded-xl bg-blush p-6 lg:sticky lg:top-6">
                  <h2 className="mb-4 font-semibold text-2xl">Your order</h2>
                  <ul className="space-y-4">
                    {data.cart.items.map((item) => (
                      <li key={item.variantId} className="flex gap-3">
                        <Photo
                          image={item.image}
                          sizes="64px"
                          className="size-16 rounded-lg"
                        />
                        <div className="flex-1">
                          <p className="font-medium leading-tight">
                            {item.productName}
                          </p>
                          <p className="text-ink-soft">
                            {item.variantName && `${item.variantName}, `}
                            {item.quantity} × {formatPrice(item.price)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-6 flex items-end gap-2">
                    <Input
                      label="Voucher code"
                      value={voucherInput}
                      onChange={(event) => setVoucherInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter") return
                        event.preventDefault()
                        setVoucherCode(voucherInput.trim())
                      }}
                      className="flex-1"
                    />
                    <Button
                      variant="secondary"
                      onClick={() => setVoucherCode(voucherInput.trim())}
                    >
                      Apply
                    </Button>
                  </div>
                  {data.voucherError && (
                    <p role="alert" className="mt-2 font-medium text-red-700">
                      {data.voucherError}
                    </p>
                  )}

                  <OrderTotals {...data} className="mt-6" />
                  <Button
                    type="submit"
                    size="lg"
                    className="mt-6 w-full"
                    busy={busy || quote.isPlaceholderData}
                    disabled={!data.shippingMethodId}
                  >
                    Place order
                  </Button>
                  <p className="mt-3 text-center text-ink-soft text-sm">
                    You pay by bank transfer after placing the order.
                  </p>
                </aside>
              </div>
            )}
          </Form>
        )
      }}
    </QueryView>
  )
}
