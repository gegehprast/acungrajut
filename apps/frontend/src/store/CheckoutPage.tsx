import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useState } from "react"
import { useNavigate } from "react-router"
import {
  Button,
  ButtonLink,
  Form,
  Input,
  Loading,
  Photo,
  QueryView,
  Textarea,
} from "@/components/ui"
import { api, unwrap } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { useTitle } from "@/lib/hooks"
import {
  DeliveryFields,
  DeliverySteps,
  deliveryValues,
  ShippingOptions,
  useDeliveryReady,
} from "./Delivery"
import { Container, PageHeader } from "./Layout"
import { OrderTotals } from "./OrderTotals"

export function CheckoutPage() {
  useTitle("Checkout")
  const ready = useDeliveryReady()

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
  const [shippingMethodId, setShippingMethodId] = useState<string>()
  const [voucherInput, setVoucherInput] = useState("")
  const [voucherCode, setVoucherCode] = useState("")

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
              <p className="text-xl">Keranjang Anda kosong.</p>
              <ButtonLink to="/collection" size="lg" className="mt-6">
                Lihat koleksi
              </ButtonLink>
            </div>
          )
        }

        async function submit(values: Record<string, string>) {
          try {
            const order = await unwrap(
              api.POST("/api/checkout", {
                body: {
                  ...deliveryValues(values),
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
                <DeliverySteps>
                  <DeliveryFields next="/checkout" />
                  <ShippingOptions
                    options={data.shippingOptions}
                    selected={data.shippingMethodId}
                    onSelect={setShippingMethodId}
                  />

                  <Textarea
                    label="Catatan untuk kami (opsional)"
                    name="note"
                    rows={2}
                  />
                </DeliverySteps>

                <aside className="h-fit rounded-xl bg-blush p-6 lg:sticky lg:top-6">
                  <h2 className="mb-4 font-semibold text-2xl">Pesanan Anda</h2>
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
                      label="Kode voucher"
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
                      Pakai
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
                    Buat pesanan
                  </Button>
                  <p className="mt-3 text-center text-ink-soft text-sm">
                    Pembayaran lewat transfer bank setelah pesanan dibuat.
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
