import { Icon } from "@/components/icons"

export function Quantity({
  value,
  max,
  onChange,
  disabled = false,
}: {
  value: number
  max: number
  onChange: (value: number) => void
  disabled?: boolean
}) {
  const button =
    "flex size-11 items-center justify-center hover:bg-blush disabled:opacity-35"
  return (
    <fieldset
      disabled={disabled}
      className="inline-flex items-center overflow-hidden rounded-lg border-2 border-secondary bg-white"
    >
      <legend className="sr-only">Jumlah</legend>
      <button
        type="button"
        aria-label="Kurangi satu"
        className={button}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Icon name="minus" />
      </button>
      <output className="min-w-8 text-center font-medium">{value}</output>
      <button
        type="button"
        aria-label="Tambah satu"
        className={button}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Icon name="plus" />
      </button>
    </fieldset>
  )
}
