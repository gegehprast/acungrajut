import { useEffect, useState } from "react"
import { Link } from "react-router"
import { Photo } from "@/components/ui"
import type { Schemas } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { LiquidPhoto } from "./LiquidPhoto"
import { prefersReducedMotion } from "./Waves"

/** How long each photo stays while hovering */
const VISIBLE_MS = 1100

export function ProductCard({
  product,
  eager,
}: {
  product: Schemas["ProductCard"]
  eager?: boolean
}) {
  const { price, maxPrice, compareAtPrice, images } = product
  const [hovered, setHovered] = useState(false)
  const [index, setIndex] = useState(0)
  const [shownId, setShownId] = useState<string>()
  const image = images[index] ?? images[0]

  function start() {
    if (images.length < 2 || prefersReducedMotion()) return
    setHovered(true)
    setIndex(1)
  }
  function stop() {
    setHovered(false)
    setIndex(0)
  }

  // Go on once the photo has finished pouring in
  useEffect(() => {
    if (!hovered || shownId !== image?.id) return
    const timer = setTimeout(
      () => setIndex((index) => (index + 1) % images.length),
      VISIBLE_MS,
    )
    return () => clearTimeout(timer)
  }, [hovered, shownId, image?.id, images.length])

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group block"
      onPointerEnter={(event) => event.pointerType === "mouse" && start()}
      onPointerLeave={stop}
      onFocus={(event) =>
        event.currentTarget.matches(":focus-visible") && start()
      }
      onBlur={stop}
    >
      <div className="relative aspect-square overflow-hidden rounded-lg border-4 border-secondary shadow-item-sm transition-transform duration-200 group-hover:-translate-y-1 group-hover:translate-x-1 sm:border-8 md:shadow-item">
        {image ? (
          <LiquidPhoto
            image={image}
            sizes="(min-width: 1920px) 500px, (min-width: 1024px) 27vw, (min-width: 768px) 30vw, 45vw"
            eager={eager}
            onShown={setShownId}
          />
        ) : (
          <Photo image={null} sizes="" className="size-full" />
        )}
        {!product.inStock && !product.madeToOrder && (
          <span className="absolute top-2 left-2 rounded-full bg-ink px-3 py-1 font-medium text-sm text-white">
            Habis
          </span>
        )}
      </div>
      <h3 className="mt-4 font-semibold leading-tight group-hover:text-main-strong md:text-xl">
        {product.name}
      </h3>
      <p className="mt-1 text-ink-soft md:text-lg">
        {maxPrice > price && "Mulai "}
        {formatPrice(price)}{" "}
        {compareAtPrice !== null && compareAtPrice > price && (
          <s className="ml-1 inline-block text-base opacity-70">
            {formatPrice(compareAtPrice)}
          </s>
        )}
      </p>
    </Link>
  )
}

export function ProductGrid({
  products,
  columns = 3,
}: {
  products: Schemas["ProductCard"][]
  columns?: 3 | 4
}) {
  return (
    <ul
      className={`grid grid-cols-2 gap-x-5 gap-y-10 md:gap-x-8 lg:gap-x-10 xl:gap-x-14 ${columns === 4 ? "lg:grid-cols-4" : "md:grid-cols-3"}`}
    >
      {products.map((product) => (
        <li key={product.id}>
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  )
}
