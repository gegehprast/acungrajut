import type { SVGProps } from "react"

/** Stroke icons in the weight of the original menu and search icons */
const paths = {
  menu: "M4 6h16M4 12h8m-8 6h16",
  search: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
  zoom: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6M7 10h6",
  close: "M6 6l12 12M18 6L6 18",
  bag: "M6 9h12l1 11H5L6 9zm3 0V7a3 3 0 016 0v2",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zm-7 8c0-3.5 3-6 7-6s7 2.5 7 6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  trash: "M5 7h14M10 7V4h4v3m-7 0l1 13h8l1-13",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  up: "M5 15l7-7 7 7",
  down: "M5 9l7 7 7-7",
  check: "M5 13l4 4L19 7",
  chart: "M5 20V10m7 10V4m7 16v-7",
  box: "M4 8l8-4 8 4v8l-8 4-8-4V8zm0 0l8 4 8-4m-8 4v8",
  tag: "M4 4h8l8 8-8 8-8-8V4zm4 4h.01",
  truck:
    "M3 6h11v10H3V6zm11 4h4l3 3v3h-7v-6zM7 19a2 2 0 100-4 2 2 0 000 4zm10 0a2 2 0 100-4 2 2 0 000 4z",
  image: "M4 5h16v14H4V5zm0 11l5-5 4 4 3-3 4 4M15 9h.01",
  pin: "M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zm0-8.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18zm0-14v5l3 2",
  page: "M6 3h8l4 4v14H6V3zm3 8h6m-6 4h6",
  chat: "M4 20l1.5-4A8 8 0 1 1 9 19.5L4 20zM9 10h6M9 13.5h4",
  pencil: "M4 20l1-4L16 5l3 3L8 19l-4 1zm10-13l3 3",
  settings:
    "M12 15a3 3 0 100-6 3 3 0 000 6zm0-12v3m0 12v3m9-9h-3M6 12H3m15.4-6.4l-2.2 2.2M7.8 16.2l-2.2 2.2m12.8 0l-2.2-2.2M7.8 7.8L5.6 5.6",
  external: "M14 4h6v6m0-6L10 14M18 14v6H4V6h6",
  grid: "M4 4h7v7H4V4zm9 0h7v7h-7V4zm-9 9h7v7H4v-7zm9 0h7v7h-7v-7z",
}

export type IconName = keyof typeof paths

export function Icon({
  name,
  className = "size-5",
  strokeWidth = 2,
  ...props
}: SVGProps<SVGSVGElement> & { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      {...props}
    >
      <path d={paths[name]} />
    </svg>
  )
}
