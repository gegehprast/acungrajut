import { Link } from "react-router"
import { Icon } from "@/components/icons"
import { Alert, ButtonLink, Photo, QueryView } from "@/components/ui"
import { formatPrice } from "@/lib/format"
import { useCart, useCartChange, useTitle } from "@/lib/hooks"
import { showError } from "@/lib/toast"
import { Container, PageHeader } from "./Layout"
import { Quantity } from "./Quantity"

export function CartPage() {
  useTitle("Keranjang Anda")
  const cart = useCart()
  const change = useCartChange()

  return (
    <>
      <PageHeader title="Keranjang Anda" />
      <Container className="max-w-4xl">
        <QueryView query={cart}>
          {({ items, subtotal }) => {
            if (items.length === 0) {
              return (
                <div className="py-10 text-center">
                  <p className="text-xl">Keranjang Anda masih kosong.</p>
                  <ButtonLink to="/collection" size="lg" className="mt-6">
                    Lihat koleksi
                  </ButtonLink>
                </div>
              )
            }
            const unavailable = items.some(
              (item) => item.quantity > item.available,
            )
            return (
              <>
                <ul className="divide-y-2 divide-blush">
                  {items.map((item) => (
                    <li
                      key={item.variantId}
                      className="grid grid-cols-[auto_1fr_auto] items-center gap-x-5 gap-y-3 py-5"
                    >
                      <Photo
                        image={item.image}
                        sizes="112px"
                        className="size-24 rounded-lg border-4 border-secondary md:size-28"
                      />
                      <div>
                        <Link
                          to={`/products/${item.productSlug}`}
                          className="font-semibold text-lg hover:text-main-strong"
                        >
                          {item.productName}
                        </Link>
                        {item.variantName && (
                          <p className="text-ink-soft">{item.variantName}</p>
                        )}
                        <p className="mt-1">{formatPrice(item.price)}</p>
                        <div className="mt-3 flex items-center gap-2">
                          <Quantity
                            value={item.quantity}
                            max={item.available}
                            disabled={change.isPending}
                            onChange={(quantity) =>
                              change.mutate(
                                {
                                  type: "set",
                                  variantId: item.variantId,
                                  quantity,
                                },
                                { onError: showError },
                              )
                            }
                          />
                          <button
                            type="button"
                            aria-label={`Hapus ${item.productName}`}
                            className="flex size-11 items-center justify-center rounded-lg text-ink-soft hover:bg-blush hover:text-ink"
                            onClick={() =>
                              change.mutate(
                                { type: "remove", variantId: item.variantId },
                                { onError: showError },
                              )
                            }
                          >
                            <Icon name="trash" />
                          </button>
                        </div>
                        {item.quantity <= item.available &&
                          item.quantity > item.readyStock && (
                            <p className="mt-2 text-ink-soft">
                              {item.readyStock > 0
                                ? `${item.readyStock} siap kirim, sisanya dibuat sesuai pesanan`
                                : "Dibuat sesuai pesanan"}
                            </p>
                          )}
                        {item.quantity > item.available && (
                          <p className="mt-2 font-medium text-red-700">
                            {item.available === 0
                              ? "Sudah habis. Hapus dulu untuk melanjutkan."
                              : `Tersisa ${item.available}. Silakan kurangi jumlahnya.`}
                          </p>
                        )}
                      </div>
                      <p className="self-start pt-1 font-semibold text-lg">
                        {formatPrice(item.price * item.quantity)}
                      </p>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-col items-end gap-4 border-secondary border-t-2 pt-6">
                  <p className="text-xl">
                    Subtotal{" "}
                    <strong className="ml-3 font-semibold">
                      {formatPrice(subtotal)}
                    </strong>
                  </p>
                  {unavailable ? (
                    <Alert>Ada barang yang perlu diperiksa dulu.</Alert>
                  ) : (
                    <ButtonLink to="/checkout" size="lg">
                      Checkout
                    </ButtonLink>
                  )}
                </div>
              </>
            )
          }}
        </QueryView>
      </Container>
    </>
  )
}
