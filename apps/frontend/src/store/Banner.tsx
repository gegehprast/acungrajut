import { useEffect, useRef, useState } from "react"
import type { Schemas } from "@/lib/api"
import { bannerDark, logoMark, photoClose, photoOpen } from "./shapes"
import { Morph, prefersReducedMotion, useCalmSvg } from "./Waves"

const SIZE = 1083
const VISIBLE_MS = 3500

/** Place a photo so that it covers the square frame around its focal point */
function cover(image: Schemas["Image"]) {
  const scale = SIZE / Math.min(image.width, image.height)
  const width = image.width * scale
  const height = image.height * scale
  const [x = 50, y = 50] = image.focus.split(" ").map(Number.parseFloat)
  return {
    href: image.src,
    width,
    height,
    x: ((SIZE - width) * x) / 100,
    y: ((SIZE - height) * y) / 100,
  }
}

const Frame = ({ color, fill }: { color?: string; fill?: string }) => (
  <rect
    x="262.292"
    y="85.7268"
    width="92.07"
    height="92.07"
    rx="7.085"
    transform="rotate(-12.8233 262.292 85.7268)"
    fill={fill}
    stroke={color}
    strokeWidth="3.83"
  />
)

/**
 * The original animated banner: the photo is revealed and hidden by a morphing
 * clip path, and switches to the next one while it is hidden.
 */
export function Banner({ slides }: { slides: Schemas["Image"][] }) {
  const waves = useCalmSvg()
  const [index, setIndex] = useState(0)
  const [closed, setClosed] = useState(false)
  const open = useRef<SVGAnimateElement>(null)
  const close = useRef<SVGAnimateElement>(null)

  useEffect(() => {
    const opening = open.current
    const closing = close.current
    if (!opening || !closing || slides.length < 2 || prefersReducedMotion()) {
      return
    }
    let timer: ReturnType<typeof setTimeout>

    const wait = () => {
      timer = setTimeout(() => {
        closing.beginElement()
        // Where the shape rests once the animation is over
        setClosed(true)
      }, VISIBLE_MS)
    }
    const showNext = () => {
      setIndex((current) => (current + 1) % slides.length)
      setClosed(false)
      opening.beginElement()
    }

    opening.addEventListener("endEvent", wait)
    closing.addEventListener("endEvent", showNext)
    wait()
    return () => {
      clearTimeout(timer)
      opening.removeEventListener("endEvent", wait)
      closing.removeEventListener("endEvent", showNext)
    }
  }, [slides.length])

  // Load the next photo while the current one is visible
  const next = slides[(index + 1) % slides.length]?.src
  useEffect(() => {
    if (next) new Image().src = next
  }, [next])

  const current = slides[index] ?? slides[0]
  const position = "absolute top-0 -right-[10rem] h-full md:-right-[13rem]"
  // On very wide screens the artwork stays at the edge of the content
  const besideContent = "xl:right-[max(0px,50vw-62rem)]"
  return (
    <>
      {/* The waves cover the part of the logo that hangs into them */}
      <svg
        viewBox="0 0 400 186.691"
        aria-hidden="true"
        className={`${position} ${besideContent}`}
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d={logoMark}
          fill="white"
          fillOpacity="0.07"
        />
      </svg>
      <svg
        ref={waves}
        viewBox="0 0 400 186.691"
        // Stretches when the screen is wider than the artwork
        preserveAspectRatio="none"
        aria-hidden="true"
        className={`${position} aspect-[400/186.691] min-w-full xl:right-0`}
      >
        <path d={bannerDark[0]} fill="var(--color-main)">
          <Morph shapes={bannerDark} seconds={20} />
        </path>
      </svg>

      {current && (
        <svg
          viewBox="0 0 400 186.691"
          fill="none"
          aria-hidden="true"
          className={`${position} ${besideContent}`}
        >
          {/* Smaller and lower on small screens, to stay clear of the text */}
          <g className="max-lg:[transform:translate(317px,136px)_scale(0.66)_translate(-317px,-120px)]">
            <g clipPath="url(#banner-photo-shape)">
              <Frame fill="url(#banner-photo)" />
            </g>
            <Frame color="var(--color-secondary)" />
          </g>
          <defs>
            <pattern
              id="banner-photo"
              patternContentUnits="objectBoundingBox"
              width="1"
              height="1"
            >
              <g transform={`scale(${1 / SIZE})`}>
                <image {...cover(current)} />
              </g>
            </pattern>
            <clipPath id="banner-photo-shape">
              <path d={closed ? photoClose.at(-1) : photoOpen.at(-1)}>
                <animate
                  ref={open}
                  attributeName="d"
                  values={photoOpen.join(";")}
                  dur="1000ms"
                  begin="indefinite"
                />
                <animate
                  ref={close}
                  attributeName="d"
                  values={photoClose.join(";")}
                  dur="700ms"
                  begin="indefinite"
                />
              </path>
            </clipPath>
          </defs>
        </svg>
      )}
    </>
  )
}
