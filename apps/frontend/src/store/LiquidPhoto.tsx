import { useEffect, useRef, useState } from "react"
import { Photo } from "@/components/ui"
import type { Schemas } from "@/lib/api"
import { photoOpen } from "./shapes"
import { prefersReducedMotion } from "./Waves"

type Image = Schemas["Image"]

// The tilted square that the banner's shapes are drawn around
const FRAME = { x: 262.292, y: 85.7268, size: 92.07, angle: -12.8233 }
const CURVE_STEPS = 8

/** A banner shape as a CSS polygon, so that it fits a frame of any size */
function toPolygon(path: string): string {
  const angle = (-FRAME.angle * Math.PI) / 180
  const points: string[] = []
  const add = (x: number, y: number) => {
    const [dx, dy] = [x - FRAME.x, y - FRAME.y]
    const left = (dx * Math.cos(angle) - dy * Math.sin(angle)) / FRAME.size
    const top = (dx * Math.sin(angle) + dy * Math.cos(angle)) / FRAME.size
    points.push(`${(left * 100).toFixed(2)}% ${(top * 100).toFixed(2)}%`)
  }

  let [x, y] = [0, 0]
  for (const [, command, values = ""] of path.matchAll(/([MLC])([^MLCZ]*)/g)) {
    const n = values
      .trim()
      .split(/[\s,]+/)
      .map(Number)
    if (command === "C") {
      const [x1 = 0, y1 = 0, x2 = 0, y2 = 0, x3 = 0, y3 = 0] = n
      for (let step = 1; step <= CURVE_STEPS; step++) {
        const t = step / CURVE_STEPS
        const bezier = (a: number, b: number, c: number, d: number) =>
          a * (1 - t) ** 3 +
          3 * b * (1 - t) ** 2 * t +
          3 * c * (1 - t) * t ** 2 +
          d * t ** 3
        add(bezier(x, x1, x2, x3), bezier(y, y1, y2, y3))
      }
      ;[x, y] = [x3, y3]
    } else {
      ;[x = 0, y = 0] = n
      add(x, y)
    }
  }
  return `polygon(${points.join(",")})`
}

const pour = photoOpen.map((path) => ({ clipPath: toPolygon(path) }))

/** Resolves when the photo can be shown, or when waiting takes too long */
const ready = (photo: HTMLImageElement | null) =>
  Promise.race([
    photo?.decode().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ])

/**
 * Fills its (relative) frame. Another photo pours over the current one, like
 * in the banner. A change during the animation waits until that is done.
 */
export function LiquidPhoto({
  image,
  sizes,
  eager,
  onShown,
}: {
  image: Image
  sizes: string
  eager?: boolean
  onShown?: (id: string) => void
}) {
  const [photos, setPhotos] = useState({ below: image, above: image })
  const layer = useRef<HTMLDivElement>(null)
  const { below, above } = photos
  const pouring = below.id !== above.id
  if (!pouring && image.id !== above.id) {
    setPhotos({ below: above, above: image })
  }

  useEffect(() => {
    if (!pouring) {
      onShown?.(above.id)
      return
    }
    const element = layer.current
    if (!element) return
    let animation: Animation | undefined
    let cancelled = false
    const finish = () => setPhotos(({ above }) => ({ below: above, above }))
    ready(element.querySelector("img")).then(() => {
      if (cancelled) return
      if (prefersReducedMotion()) return finish()
      animation = element.animate(pour, { duration: 900, fill: "forwards" })
      animation.onfinish = finish
    })
    return () => {
      cancelled = true
      animation?.cancel()
    }
  }, [pouring, above.id, onShown])

  return (pouring ? [below, above] : [above]).map((photo, index) => (
    <div
      key={photo.id}
      ref={index === 1 ? layer : undefined}
      className="absolute inset-0"
      style={index === 1 ? pour[0] : undefined}
    >
      <Photo
        image={photo}
        sizes={sizes}
        eager={eager || index === 1}
        className="size-full"
      />
    </div>
  ))
}
