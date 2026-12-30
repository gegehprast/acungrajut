import { type PointerEvent, useEffect, useRef, useState } from "react"
import { Icon } from "@/components/icons"
import { Photo } from "@/components/ui"
import type { Schemas } from "@/lib/api"

const MAX_SCALE = 4
const CLICK_SCALE = 2.5
const FIT = { scale: 1, x: 0, y: 0 }

const clamp = (value: number, limit: number) =>
  Math.min(limit, Math.max(-limit, value))

const roundButton =
  "flex size-12 items-center justify-center rounded-full bg-ink/60 text-white hover:bg-main-strong disabled:opacity-40 disabled:hover:bg-ink/60 focus-visible:outline-white"

/** Photos over the whole screen: arrows, swiping, and zooming in anywhere */
export function PhotoViewer({
  images,
  index,
  title,
  onIndex,
  onClose,
}: {
  images: Schemas["Image"][]
  index: number
  title: string
  onIndex: (index: number) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef({ x: 0, y: 0, moved: false, pinched: false })
  const [view, setView] = useState(FIT)
  const [dragging, setDragging] = useState(false)
  const image = images[index]
  const many = images.length > 1

  function show(next: number) {
    setView(FIT)
    onIndex((next + images.length) % images.length)
  }

  /** Zoom while the point under the pointer stays in place */
  function zoom(
    change: (scale: number) => number,
    at?: { x: number; y: number },
  ) {
    const box = stage.current?.getBoundingClientRect()
    if (!box) return
    const x = at ? at.x - box.left - box.width / 2 : 0
    const y = at ? at.y - box.top - box.height / 2 : 0
    setView((view) => {
      const scale = Math.min(MAX_SCALE, Math.max(1, change(view.scale)))
      const ratio = scale / view.scale
      return {
        scale,
        x: clamp(x - (x - view.x) * ratio, (box.width * (scale - 1)) / 2),
        y: clamp(y - (y - view.y) * ratio, (box.height * (scale - 1)) / 2),
      }
    })
  }
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom

  useEffect(() => {
    dialog.current?.showModal()
    const element = stage.current
    // React's own wheel listener can't stop the page from scrolling
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomRef.current((scale) => scale * Math.exp(-event.deltaY / 400), {
        x: event.clientX,
        y: event.clientY,
      })
    }
    element?.addEventListener("wheel", onWheel, { passive: false })
    return () => element?.removeEventListener("wheel", onWheel)
  }, [])

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0) return
    stage.current?.setPointerCapture(event.pointerId)
    const point = { x: event.clientX, y: event.clientY }
    if (fingers.current.size === 0) {
      gesture.current = { ...point, moved: false, pinched: false }
    } else {
      gesture.current.pinched = true
    }
    fingers.current.set(event.pointerId, point)
    setDragging(true)
  }

  function onPointerMove(event: PointerEvent) {
    const last = fingers.current.get(event.pointerId)
    if (!last) return
    const point = { x: event.clientX, y: event.clientY }
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)
    fingers.current.set(event.pointerId, point)
    const { current: start } = gesture
    if (Math.hypot(point.x - start.x, point.y - start.y) > 8) start.moved = true

    if (other) {
      const [, fixed] = other
      const distance = (from: { x: number; y: number }) =>
        Math.hypot(from.x - fixed.x, from.y - fixed.y) || 1
      const ratio = distance(point) / distance(last)
      zoom((scale) => scale * ratio, {
        x: (point.x + fixed.x) / 2,
        y: (point.y + fixed.y) / 2,
      })
    } else if (view.scale > 1) {
      const box = stage.current?.getBoundingClientRect()
      if (!box) return
      setView(({ scale, x, y }) => ({
        scale,
        x: clamp(x + point.x - last.x, (box.width * (scale - 1)) / 2),
        y: clamp(y + point.y - last.y, (box.height * (scale - 1)) / 2),
      }))
    }
  }

  function onPointerEnd(event: PointerEvent) {
    if (!fingers.current.delete(event.pointerId)) return
    if (fingers.current.size > 0) return
    setDragging(false)
    const { x, y, moved, pinched } = gesture.current
    if (event.type === "pointercancel" || pinched) return
    if (!moved) {
      const target = document.elementFromPoint(event.clientX, event.clientY)
      if (!(target instanceof HTMLImageElement)) dialog.current?.close()
      else {
        zoom((scale) => (scale > 1 ? 1 : CLICK_SCALE), {
          x: event.clientX,
          y: event.clientY,
        })
      }
      return
    }
    const dx = event.clientX - x
    const sideways =
      Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(event.clientY - y)
    if (many && view.scale === 1 && sideways) show(index + (dx < 0 ? 1 : -1))
  }

  if (!image) return null
  return (
    <dialog
      ref={dialog}
      aria-label={`Foto ${title}`}
      onClose={onClose}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (many && event.key === "ArrowLeft") show(index - 1)
        if (many && event.key === "ArrowRight") show(index + 1)
        if (event.key === "+" || event.key === "=") zoom((scale) => scale * 1.5)
        if (event.key === "-") zoom((scale) => scale / 1.5)
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none select-none overflow-hidden bg-ink/95 text-white backdrop:bg-ink/50"
    >
      <div
        ref={stage}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className={`absolute inset-0 touch-none ${view.scale > 1 ? (dragging ? "cursor-grabbing" : "cursor-grab") : ""}`}
      >
        <div
          className={`flex size-full items-center justify-center p-3 md:p-16 ${dragging ? "" : "transition-transform duration-200 motion-reduce:transition-none"}`}
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          <Photo
            key={image.id}
            image={image}
            eager
            // Or the browser drags the image file instead of moving the view
            draggable={false}
            // Zooming in loads the largest version
            sizes={view.scale > 1 ? "250vw" : "100vw"}
            className={`pointer-events-auto h-auto max-h-full w-auto max-w-full rounded-lg ${view.scale > 1 ? "" : "cursor-zoom-in"}`}
          />
        </div>
      </div>

      {many && (
        <p
          aria-live="polite"
          className="absolute top-5 left-5 rounded-full bg-ink/60 px-4 py-1.5 font-medium"
        >
          {index + 1} / {images.length}
        </p>
      )}
      <div className="absolute top-3 right-3 flex gap-2">
        <button
          type="button"
          aria-label="Perkecil"
          disabled={view.scale === 1}
          onClick={() => zoom((scale) => scale / 1.5)}
          className={`${roundButton} max-md:hidden`}
        >
          <Icon name="minus" />
        </button>
        <button
          type="button"
          aria-label="Perbesar"
          disabled={view.scale === MAX_SCALE}
          onClick={() => zoom((scale) => scale * 1.5)}
          className={`${roundButton} max-md:hidden`}
        >
          <Icon name="plus" />
        </button>
        <button
          type="button"
          aria-label="Tutup"
          onClick={() => dialog.current?.close()}
          className={roundButton}
        >
          <Icon name="close" className="size-6" />
        </button>
      </div>
      {many && (
        <PhotoArrows onStep={(step) => show(index + step)} className="px-3" />
      )}
    </dialog>
  )
}

/** Previous and next, at the sides of a (relative) frame */
export function PhotoArrows({
  onStep,
  className = "",
}: {
  onStep: (step: 1 | -1) => void
  className?: string
}) {
  return (
    <div
      className={`pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-between *:pointer-events-auto ${className}`}
    >
      <button
        type="button"
        aria-label="Foto sebelumnya"
        onClick={() => onStep(-1)}
        className={roundButton}
      >
        <Icon name="left" className="size-6" />
      </button>
      <button
        type="button"
        aria-label="Foto berikutnya"
        onClick={() => onStep(1)}
        className={roundButton}
      >
        <Icon name="right" className="size-6" />
      </button>
    </div>
  )
}
