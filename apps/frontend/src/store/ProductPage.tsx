import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import Markdown from "react-markdown"
import { Link, useParams } from "react-router"
import { Icon } from "@/components/icons"
import { Button, ButtonLink, Photo, QueryView } from "@/components/ui"
import { api, type Schemas, unwrap } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { useCartChange, useTitle } from "@/lib/hooks"
import { showError, showToast } from "@/lib/toast"
import { Container } from "./Layout"
import { LiquidPhoto } from "./LiquidPhoto"
import { PhotoArrows, PhotoViewer } from "./PhotoViewer"
import { ProductGrid } from "./ProductCard"
import { Quantity } from "./Quantity"
import { WaveUpper } from "./Waves"

export function ProductPage() {
  const { slug = "" } = useParams()
  const product = useQuery({
    queryKey: ["product", slug],
    queryFn: () =>
      unwrap(api.GET("/api/products/{slug}", { params: { path: { slug } } })),
  })
  useTitle(product.data?.name)

  return (
    <>
      <div className="bg-main pt-16 md:pt-24 lg:pt-28" />
      <WaveUpper className="-mt-px" />
      <Container className="relative -mt-[min(6vw,115px)]">
        <QueryView query={product}>
          {(data) => <Product key={data.id} product={data} />}
        </QueryView>
      </Container>
    </>
  )
}

function Product({ product }: { product: Schemas["ProductDetail"] }) {
  const { variants, images } = product
  const [variantId, setVariantId] = useState(
    () => (variants.find(({ stock }) => stock > 0) ?? variants[0])?.id,
  )
  const [imageId, setImageId] = useState<string | null>(null)
  const [viewing, setViewing] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const change = useCartChange()

  const variant = variants.find(({ id }) => id === variantId)
  const imageIndex = Math.max(
    0,
    images.findIndex(({ id }) => id === (imageId ?? variant?.imageId)),
  )
  const image = images[imageIndex]
  const showPhoto = (index: number) =>
    setImageId(images[(index + images.length) % images.length]?.id ?? null)
  const stock = variant?.stock ?? 0
  const limit = product.madeToOrder ? 20 : Math.min(stock, 20)

  const facts = [
    { label: "Bahan", value: product.material },
    { label: "Ukuran", value: product.dimensions },
    {
      label: "Berat",
      value: product.weightGrams > 0 && `${product.weightGrams} g`,
    },
  ].filter(({ value }) => value)

  function addToCart() {
    if (!variant) return
    change.mutate(
      { type: "add", variantId: variant.id, quantity },
      {
        onSuccess: () => showToast(`${product.name} masuk ke keranjang`),
        onError: showError,
      },
    )
  }

  return (
    <>
      <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-2 lg:gap-16">
        <div>
          <div className="overflow-hidden rounded-xl border-8 border-secondary shadow-item">
            <div className="relative aspect-[4/5]">
              {image ? (
                <>
                  <LiquidPhoto
                    image={image}
                    eager
                    sizes="(min-width: 1536px) 610px, (min-width: 768px) 42vw, 92vw"
                  />
                  <button
                    type="button"
                    aria-label="Perbesar foto"
                    onClick={() => setViewing(true)}
                    className="group absolute inset-0 flex cursor-zoom-in! items-end justify-end p-3 -outline-offset-4!"
                  >
                    <span className="flex size-12 items-center justify-center rounded-full bg-ink/60 text-white group-hover:bg-main-strong">
                      <Icon name="zoom" className="size-6" />
                    </span>
                  </button>
                  {images.length > 1 && (
                    <PhotoArrows
                      className="px-3"
                      onStep={(step) => showPhoto(imageIndex + step)}
                    />
                  )}
                </>
              ) : (
                <Photo image={null} sizes="" className="size-full" />
              )}
            </div>
          </div>
          {images.length > 1 && (
            <div className="mt-6 flex flex-wrap gap-3">
              {images.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Tampilkan ${item.alt || "foto"}`}
                  aria-pressed={item.id === image?.id}
                  onClick={() => setImageId(item.id)}
                  className="overflow-hidden rounded-lg border-4 border-secondary aria-pressed:border-main-strong"
                >
                  <Photo image={item} sizes="80px" className="size-18" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="md:pt-[min(6vw,115px)]">
          {product.category && (
            <Link
              to={`/collection?category=${product.category.slug}`}
              className="font-medium text-main-strong underline-offset-4 hover:underline"
            >
              {product.category.name}
            </Link>
          )}
          <h1 className="mt-1 font-semibold text-4xl leading-tight lg:text-5xl">
            {product.name}
          </h1>
          {variant && (
            <p className="mt-4 text-2xl">
              {formatPrice(variant.price)}
              {variant.compareAtPrice !== null &&
                variant.compareAtPrice > variant.price && (
                  <s className="ml-3 text-ink-soft text-xl">
                    {formatPrice(variant.compareAtPrice)}
                  </s>
                )}
            </p>
          )}

          {variants.length > 1 && (
            <fieldset className="mt-6">
              <legend className="mb-2 font-medium">Pilih varian</legend>
              <div className="flex flex-wrap gap-2">
                {variants.map((item) => (
                  <label
                    key={item.id}
                    className="cursor-pointer rounded-lg border-2 border-secondary px-4 py-2 font-medium has-checked:border-main-strong has-checked:bg-blush has-focus-visible:outline-3"
                  >
                    <input
                      type="radio"
                      name="variant"
                      className="sr-only"
                      checked={item.id === variantId}
                      onChange={() => {
                        setVariantId(item.id)
                        setImageId(null)
                        setQuantity(1)
                      }}
                    />
                    <span
                      className={
                        item.stock === 0 && !product.madeToOrder
                          ? "line-through"
                          : ""
                      }
                    >
                      {item.name}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-4">
            {limit > 0 && (
              <Quantity value={quantity} max={limit} onChange={setQuantity} />
            )}
            <Button
              size="lg"
              disabled={limit === 0}
              busy={change.isPending}
              onClick={addToCart}
            >
              {limit === 0 ? "Habis" : "Pesan apa adanya"}
            </Button>
          </div>
          <p className="mt-3 text-ink-soft">
            {quantity <= stock
              ? "Siap kirim"
              : product.madeToOrder
                ? stock > 0
                  ? `${stock} siap kirim, sisanya kami buatkan untuk Anda`
                  : "Dibuat khusus setelah Anda memesan"
                : "Sudah tidak tersedia, tetapi Anda bisa minta dibuatkan yang serupa"}
          </p>

          <div className="mt-6 max-w-md rounded-lg border-2 border-secondary px-5 py-4">
            <p>Ingin warna, ukuran, atau detail yang berbeda?</p>
            <ButtonLink
              to={`/custom?product=${product.slug}`}
              variant="secondary"
              className="mt-3"
            >
              <Icon name="pencil" />
              Minta penyesuaian
            </ButtonLink>
          </div>

          <div className="prose-store mt-8 max-w-prose">
            <Markdown>{product.description}</Markdown>
          </div>

          {facts.length > 0 && (
            <dl className="mt-8 grid max-w-md grid-cols-[auto_1fr] gap-x-8 gap-y-2 rounded-lg bg-blush px-5 py-4">
              {facts.map(({ label, value }) => (
                <div key={label} className="contents">
                  <dt className="font-medium">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>

      {viewing && (
        <PhotoViewer
          images={images}
          index={imageIndex}
          title={product.name}
          onIndex={showPhoto}
          onClose={() => setViewing(false)}
        />
      )}

      {product.related.length > 0 && (
        <section className="mt-24">
          <h2 className="mb-8 font-semibold text-3xl">Mungkin Anda suka</h2>
          <ProductGrid products={product.related} columns={4} />
        </section>
      )}
    </>
  )
}
