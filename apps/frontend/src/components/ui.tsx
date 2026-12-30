import {
  type ButtonHTMLAttributes,
  createContext,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  use,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"
import { Link, type LinkProps } from "react-router"
import { ApiError, type Schemas } from "@/lib/api"
import { dismissToast, useToasts } from "@/lib/toast"
import { Icon } from "./icons"

// --- Buttons ---------------------------------------------------------------

const buttonVariants = {
  primary: "bg-main-strong text-white hover:bg-main-dark",
  secondary: "border-2 border-secondary bg-white text-ink hover:bg-blush",
  danger: "border-2 border-red-200 bg-white text-red-700 hover:bg-red-50",
  ghost: "text-main-strong hover:bg-blush",
  /** For the dark pink areas */
  light: "bg-white text-main-dark hover:bg-blush",
  outline: "border-2 border-white text-white hover:bg-white/15",
}
const buttonSizes = {
  sm: "gap-1.5 px-3 py-1.5 text-sm",
  md: "gap-2 px-5 py-2.5",
  lg: "gap-2 px-7 py-3.5 text-lg",
}

export interface ButtonStyle {
  variant?: keyof typeof buttonVariants
  size?: keyof typeof buttonSizes
}

export const buttonClass = ({
  variant = "primary",
  size = "md",
}: ButtonStyle) =>
  `inline-flex items-center justify-center rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${buttonVariants[variant]} ${buttonSizes[size]}`

export function Button({
  variant,
  size,
  busy = false,
  className = "",
  disabled,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyle & { busy?: boolean }) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy}
      className={`${buttonClass({ variant, size })} ${busy ? "animate-pulse" : ""} ${className}`}
      {...props}
    />
  )
}

export function ButtonLink({
  variant,
  size,
  className = "",
  ...props
}: LinkProps & ButtonStyle) {
  return (
    <Link
      className={`${buttonClass({ variant, size })} ${className}`}
      {...props}
    />
  )
}

// --- Forms -----------------------------------------------------------------

const FieldErrors = createContext<Record<string, string>>({})

/**
 * A form that shows the API's validation messages on the matching fields.
 * `onSubmit` receives all named fields; checkboxes are not included.
 */
export function Form({
  onSubmit,
  children,
  className,
}: {
  onSubmit: (values: Record<string, string>) => Promise<unknown>
  children: ReactNode | ((busy: boolean) => ReactNode)
  className?: string
}) {
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const values: Record<string, string> = {}
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string") values[key] = value
    }
    setBusy(true)
    setError(null)
    try {
      await onSubmit(values)
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause
          : new ApiError("Terjadi kesalahan. Silakan coba lagi.", 0),
      )
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (error) {
      form.current
        ?.querySelector<HTMLElement>("[aria-invalid=true], [role=alert]")
        ?.scrollIntoView({ block: "center", behavior: "smooth" })
    }
  }, [error])

  return (
    <form ref={form} onSubmit={submit} className={className} noValidate>
      <FieldErrors value={error?.fields ?? {}}>
        {error && <Alert className="mb-5">{error.message}</Alert>}
        {typeof children === "function" ? children(busy) : children}
      </FieldErrors>
    </form>
  )
}

/** For forms with their own state: provide errors to the fields inside */
export function FieldErrorProvider({
  error,
  children,
}: {
  error: unknown
  children: ReactNode
}) {
  return (
    <FieldErrors value={error instanceof ApiError ? error.fields : {}}>
      {children}
    </FieldErrors>
  )
}

const controlClass =
  "w-full rounded-lg border-2 border-secondary bg-white px-3.5 py-2.5 text-ink placeholder:text-ink-soft/60 aria-invalid:border-red-600"

interface FieldProps {
  label: string
  hint?: ReactNode
  /** Overrides `name` for finding the API's error message */
  errorKey?: string
}

function FieldFrame({
  id,
  label,
  hint,
  error,
  className = "",
  children,
}: Omit<FieldProps, "errorKey"> & {
  id: string
  error?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p
          id={`${id}-note`}
          className={`mt-1.5 text-sm ${error ? "font-medium text-red-700" : "text-ink-soft"}`}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

function useField(errorKey: string | undefined, hasHint: boolean) {
  const id = useId()
  const error = use(FieldErrors)[errorKey ?? ""]
  return {
    id,
    error,
    aria: {
      id,
      "aria-invalid": Boolean(error),
      "aria-describedby": error || hasHint ? `${id}-note` : undefined,
    },
  }
}

export function Input({
  label,
  hint,
  errorKey,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & FieldProps) {
  const { id, error, aria } = useField(errorKey ?? props.name, Boolean(hint))
  return (
    <FieldFrame {...{ id, label, hint, error, className }}>
      <input {...aria} {...props} className={controlClass} />
    </FieldFrame>
  )
}

export function Textarea({
  label,
  hint,
  errorKey,
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps) {
  const { id, error, aria } = useField(errorKey ?? props.name, Boolean(hint))
  return (
    <FieldFrame {...{ id, label, hint, error, className }}>
      <textarea rows={4} {...aria} {...props} className={controlClass} />
    </FieldFrame>
  )
}

export function Select({
  label,
  hint,
  errorKey,
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & FieldProps) {
  const { id, error, aria } = useField(errorKey ?? props.name, Boolean(hint))
  return (
    <FieldFrame {...{ id, label, hint, error, className }}>
      <select {...aria} {...props} className={controlClass} />
    </FieldFrame>
  )
}

export function Checkbox({
  label,
  className = "",
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: string }) {
  return (
    <label className={`flex items-center gap-2.5 ${className}`}>
      <input type="checkbox" {...props} className="size-5 accent-main-strong" />
      {label}
    </label>
  )
}

// --- Feedback --------------------------------------------------------------

export function Alert({
  tone = "error",
  className = "",
  children,
}: {
  tone?: "error" | "info"
  className?: string
  children: ReactNode
}) {
  const colors =
    tone === "error" ? "bg-red-50 text-red-800" : "bg-blush text-ink"
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={`rounded-lg px-4 py-3 ${colors} ${className}`}
    >
      {children}
    </div>
  )
}

export function Loading({ className = "py-24" }: { className?: string }) {
  return (
    <output className={`flex justify-center ${className}`}>
      <span className="size-9 animate-spin rounded-full border-4 border-secondary border-t-main-strong" />
      <span className="sr-only">Memuat</span>
    </output>
  )
}

export function ErrorMessage({
  error,
  retry,
}: {
  error: unknown
  retry?: () => void
}) {
  const notFound = error instanceof ApiError && error.status === 404
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <h2 className="text-2xl font-semibold">
        {notFound ? "Tidak ditemukan" : "Tidak berhasil"}
      </h2>
      <p className="mt-2 text-ink-soft">
        {error instanceof Error ? error.message : "Terjadi kesalahan."}
      </p>
      {retry && !notFound && (
        <Button className="mt-6" onClick={retry}>
          Coba lagi
        </Button>
      )}
    </div>
  )
}

/** Loading and error states for a query; children get the data */
export function QueryView<T>({
  query,
  children,
}: {
  query: {
    data: T | undefined
    error: unknown
    refetch: () => unknown
  }
  children: (data: T) => ReactNode
}) {
  if (query.data !== undefined) return children(query.data)
  if (query.error) {
    return <ErrorMessage error={query.error} retry={() => query.refetch()} />
  }
  return <Loading />
}

export function Toasts() {
  const toasts = useToasts()
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-lg px-4 py-3 font-medium text-white shadow-lg ${toast.tone === "error" ? "bg-red-700" : "bg-ink"}`}
        >
          {toast.message}
          <button
            type="button"
            aria-label="Tutup"
            onClick={() => dismissToast(toast.id)}
          >
            <Icon name="close" className="size-4" />
          </button>
        </div>
      ))}
    </div>
  )
}

// --- Content ---------------------------------------------------------------

/** A responsive photo that keeps its focal point visible when cropped */
export function Photo({
  image,
  sizes,
  className = "",
  eager = false,
  draggable,
}: {
  image: Schemas["Image"] | null
  sizes: string
  className?: string
  eager?: boolean
  draggable?: boolean
}) {
  if (!image) {
    return (
      <div
        className={`flex items-center justify-center bg-blush text-main ${className}`}
      >
        <Icon name="image" className="size-1/4" strokeWidth={1.5} />
      </div>
    )
  }
  return (
    <img
      src={image.src}
      srcSet={image.srcSet}
      sizes={sizes}
      width={image.width}
      height={image.height}
      alt={image.alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
      draggable={draggable}
      className={`object-cover ${className}`}
      style={{
        objectPosition: image.focus,
        backgroundImage: `url(${image.placeholder})`,
        backgroundPosition: image.focus,
        backgroundSize: "cover",
      }}
    />
  )
}

const badgeTones = {
  neutral: "bg-stone-100 text-stone-700",
  pink: "bg-blush text-main-dark",
  green: "bg-green-100 text-green-800",
  amber: "bg-amber-100 text-amber-900",
  blue: "bg-sky-100 text-sky-900",
  red: "bg-red-100 text-red-800",
}

export type BadgeTone = keyof typeof badgeTones

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: BadgeTone
  children: ReactNode
}) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-medium ${badgeTones[tone]}`}
    >
      {children}
    </span>
  )
}

export function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number
  pageSize: number
  total: number
  onChange: (page: number) => void
}) {
  const pages = Math.ceil(total / pageSize)
  if (pages <= 1) return null
  return (
    <nav
      aria-label="Halaman"
      className="mt-8 flex items-center justify-center gap-4"
    >
      <Button
        variant="secondary"
        size="sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <Icon name="left" className="size-4" /> Sebelumnya
      </Button>
      <span>
        Halaman {page} dari {pages}
      </span>
      <Button
        variant="secondary"
        size="sm"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        Berikutnya <Icon name="right" className="size-4" />
      </Button>
    </nav>
  )
}

/** Built on <dialog>, which handles focus, Escape and the backdrop */
export function Modal({
  title,
  onClose,
  wide = false,
  children,
}: {
  title: string
  onClose: () => void
  wide?: boolean
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current?.close()
      }}
      onKeyDown={(event) => event.stopPropagation()}
      className={`m-auto max-h-[90dvh] w-[calc(100%-2rem)] rounded-xl bg-white text-ink backdrop:bg-ink/50 ${wide ? "max-w-4xl" : "max-w-lg"}`}
    >
      <div className="p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">{title}</h2>
          <button
            type="button"
            aria-label="Tutup"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" className="size-6" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
