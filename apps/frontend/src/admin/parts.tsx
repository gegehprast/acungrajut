import { type ReactNode, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { Icon } from "@/components/icons"
import { Button, Textarea } from "@/components/ui"
import { WhatsAppButton } from "@/components/WhatsApp"
import { showError, showToast } from "@/lib/toast"

export function AdminHeader({
  title,
  back,
  children,
}: {
  title: ReactNode
  back?: { to: string; label: string }
  children?: ReactNode
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link
          to={back.to}
          className="mb-2 inline-flex items-center gap-1 text-main-strong hover:underline"
        >
          <Icon name="left" className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-semibold text-3xl">{title}</h1>
        <div className="flex flex-wrap gap-3">{children}</div>
      </div>
    </div>
  )
}

export function Card({
  title,
  className = "",
  children,
}: {
  title?: string
  className?: string
  children: ReactNode
}) {
  return (
    <section
      className={`rounded-xl border-2 border-secondary/60 bg-white p-5 ${className}`}
    >
      {title && <h2 className="mb-4 font-semibold text-xl">{title}</h2>}
      {children}
    </section>
  )
}

/** A table that scrolls sideways on small screens */
export function Table({
  head,
  empty,
  children,
}: {
  head: string[]
  /** Shown instead of the table when there are no rows */
  empty?: string | false
  children: ReactNode
}) {
  if (empty) {
    return (
      <p className="rounded-xl bg-blush px-5 py-12 text-center text-ink-soft">
        {empty}
      </p>
    )
  }
  return (
    <div className="relative overflow-x-auto rounded-xl border-2 border-secondary/60">
      <table className="w-full text-left [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5 [&_tr+tr]:border-secondary/40 [&_tr+tr]:border-t">
        <thead className="bg-blush">
          <tr>
            {head.map((title) => (
              <th
                key={title}
                className="whitespace-nowrap font-medium text-ink-soft"
              >
                {title || <span className="sr-only">Tindakan</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="border-secondary/60 border-t-2">{children}</tbody>
      </table>
    </div>
  )
}

/** Search text, page and one filter, kept in the URL */
export function useListParams(filter: string) {
  const [params, setParams] = useSearchParams()
  function set(name: string, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(name, value)
        else next.delete(name)
        if (name !== "page") next.delete("page")
        return next
      },
      { replace: name === "search" },
    )
  }
  return {
    search: params.get("search") ?? "",
    page: Math.max(1, Number(params.get("page")) || 1),
    filter: params.get(filter) ?? "",
    setSearch: (value: string) => set("search", value),
    setPage: (value: number) => set("page", String(value)),
    setFilter: (value: string) => set(filter, value),
  }
}

export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <input
      type="search"
      aria-label={placeholder}
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        // May be inside a form that must not be submitted from here
        if (event.key === "Enter") event.preventDefault()
      }}
      className="w-full max-w-xs rounded-lg border-2 border-secondary px-3 py-2"
    />
  )
}

export function FilterTabs({
  value,
  options,
  onChange,
}: {
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="rounded-full px-3 py-1.5 font-medium text-sm hover:bg-blush aria-pressed:bg-ink aria-pressed:text-white"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function DeleteButton({
  what,
  onDelete,
}: {
  /** Used in the question: "Hapus {what}?" */
  what: string
  onDelete: () => Promise<unknown>
}) {
  const [busy, setBusy] = useState(false)
  async function remove() {
    if (!confirm(`Hapus ${what}? Ini tidak bisa dibatalkan.`)) return
    setBusy(true)
    try {
      await onDelete()
      showToast("Sudah dihapus")
    } catch (error) {
      showError(error)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button variant="danger" size="sm" busy={busy} onClick={remove}>
      Hapus
    </Button>
  )
}

/** Number inputs give strings; empty means "not set" */
export const toNumber = (value: string | undefined) =>
  Math.round(Number(value) || 0)
export const toOptionalNumber = (value: string | undefined) =>
  value?.trim() ? Math.round(Number(value) || 0) : null

/** A ready-written message that staff can adjust and send on WhatsApp */
export function CustomerMessage({
  phone,
  text: initial,
}: {
  /** Empty when the number isn't known */
  phone: string
  text: string
}) {
  const [text, setText] = useState(initial)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      showToast("Pesan sudah disalin")
    } catch {
      showToast("Browser ini tidak bisa menyalin", "error")
    }
  }

  return (
    <div>
      <Textarea
        label="Pesan"
        rows={10}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="mt-4 flex flex-wrap gap-3">
        {phone && (
          <WhatsAppButton phone={phone} text={text}>
            Kirim lewat WhatsApp
          </WhatsAppButton>
        )}
        <Button variant="secondary" onClick={copy}>
          Salin
        </Button>
      </div>
    </div>
  )
}
