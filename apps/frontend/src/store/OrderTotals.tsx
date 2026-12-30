import { formatPrice } from "@/lib/format"

export function OrderTotals({
  subtotal,
  shippingCost,
  discount,
  total,
  voucherCode,
  className = "",
}: {
  subtotal: number
  shippingCost: number
  discount: number
  total: number
  voucherCode?: string | null
  className?: string
}) {
  const row = "flex justify-between gap-4"
  return (
    <dl className={`space-y-1.5 ${className}`}>
      <div className={row}>
        <dt>Subtotal</dt>
        <dd>{formatPrice(subtotal)}</dd>
      </div>
      <div className={row}>
        <dt>Ongkos kirim</dt>
        <dd>{formatPrice(shippingCost)}</dd>
      </div>
      {discount > 0 && (
        <div className={row}>
          <dt>Diskon{voucherCode && ` (${voucherCode})`}</dt>
          <dd>-{formatPrice(discount)}</dd>
        </div>
      )}
      <div
        className={`${row} border-secondary border-t-2 pt-2.5 font-semibold text-xl`}
      >
        <dt>Total</dt>
        <dd>{formatPrice(total)}</dd>
      </div>
    </dl>
  )
}
