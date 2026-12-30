import { useState } from "react"
import { formatCompact, formatPrice } from "@/lib/format"
import { Card } from "./parts"

interface Day {
  day: string
  revenue: number
  orders: number
}

const dayFormat = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
})
const formatDay = (day: string) => dayFormat.format(new Date(day))

/** A round axis maximum: 1, 2 or 5 times a power of ten */
function niceMaximum(value: number): number {
  if (value <= 0) return 100_000
  const power = 10 ** Math.floor(Math.log10(value))
  const factor = [1, 2, 5, 10].find((step) => step * power >= value) ?? 10
  return factor * power
}

/** Revenue of paid orders per day */
export function SalesChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null)
  const maximum = niceMaximum(Math.max(...days.map(({ revenue }) => revenue)))
  const revenue = days.reduce((sum, day) => sum + day.revenue, 0)
  const orders = days.reduce((sum, day) => sum + day.orders, 0)
  const selected = active === null ? null : days[active]

  return (
    <Card title="Penjualan 30 hari terakhir">
      {/* Doubles as the readout for the hovered bar */}
      <p className="mb-5 flex flex-wrap items-baseline gap-x-3">
        <strong className="font-semibold text-3xl">
          {formatPrice(selected?.revenue ?? revenue)}
        </strong>
        <span className="text-ink-soft">
          dari {selected?.orders ?? orders} pesanan dibayar
          {selected && ` pada ${formatDay(selected.day)}`}
        </span>
      </p>

      <div className="flex gap-3" aria-hidden="true">
        <div className="relative h-52 w-10 text-right text-ink-soft text-sm">
          {[1, 0.5, 0].map((share) => (
            <span
              key={share}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${(1 - share) * 100}%` }}
            >
              {formatCompact(maximum * share)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-52">
            {[0, 50, 100].map((top) => (
              <div
                key={top}
                className={`absolute inset-x-0 border-t ${top === 100 ? "border-stone-400" : "border-stone-200"}`}
                style={{ top: `${top}%` }}
              />
            ))}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: the table below has the same data */}
            <div
              className="absolute inset-0 flex"
              onMouseLeave={() => setActive(null)}
            >
              {days.map((day, index) => (
                // The whole column is the target, not just the bar
                // biome-ignore lint/a11y/noStaticElementInteractions: see above
                <div
                  key={day.day}
                  className="flex flex-1 items-end justify-center px-px hover:bg-stone-100"
                  onMouseEnter={() => setActive(index)}
                  onTouchStart={() => setActive(index)}
                >
                  <div
                    className="w-full max-w-6 rounded-t bg-main-light"
                    style={{
                      height: `${(day.revenue / maximum) * 100}%`,
                      minHeight: day.revenue > 0 ? 2 : 0,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex justify-between text-ink-soft text-sm">
            {[0, 10, 20, days.length - 1].map((index) => (
              <span key={index}>{formatDay(days[index]?.day ?? "")}</span>
            ))}
          </div>
        </div>
      </div>

      <details className="mt-4">
        <summary className="w-fit text-main-strong">
          Tampilkan sebagai tabel
        </summary>
        <table className="mt-3 w-full max-w-md">
          <thead>
            <tr className="text-left text-ink-soft">
              <th className="font-medium">Tanggal</th>
              <th className="text-right font-medium">Pesanan</th>
              <th className="text-right font-medium">Pendapatan</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.day}>
                <td>{formatDay(day.day)}</td>
                <td className="text-right">{day.orders}</td>
                <td className="text-right">{formatPrice(day.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  )
}
