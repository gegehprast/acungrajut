import { useEffect, useRef } from "react"
import { waveLower, waveUpper } from "./shapes"

export function Morph({
  shapes,
  seconds,
}: {
  shapes: string[]
  seconds: number
}) {
  return (
    <animate
      attributeName="d"
      values={shapes.join(";")}
      dur={`${seconds}s`}
      repeatCount="indefinite"
    />
  )
}

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** SVG animations ignore the reduced motion setting, so pause them here */
export function useCalmSvg() {
  const svg = useRef<SVGSVGElement>(null)
  useEffect(() => {
    if (prefersReducedMotion()) svg.current?.pauseAnimations()
  }, [])
  return svg
}

function Wave({
  shapes,
  seconds,
  className,
}: {
  shapes: string[]
  seconds: number
  className: string
}) {
  const svg = useCalmSvg()
  return (
    <svg
      ref={svg}
      viewBox="0 0 400 77"
      // From 1920px on it only gets wider, not higher
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`pointer-events-none block h-[min(19.25vw,370px)] w-full text-main ${className}`}
    >
      <path d={shapes[0]} fill="currentColor">
        <Morph shapes={shapes} seconds={seconds} />
      </path>
    </svg>
  )
}

export const WaveUpper = ({ className = "" }) => (
  <Wave shapes={waveUpper} seconds={10} className={className} />
)

export const WaveLower = ({ className = "" }) => (
  <Wave shapes={waveLower} seconds={15} className={className} />
)
