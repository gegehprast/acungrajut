import type { ShippingMethod, Voucher } from "@/db/schemas"

/** Pure price calculations, shared by the checkout preview and the order */

export function shippingCost(
  method: Pick<ShippingMethod, "basePrice" | "pricePerKg">,
  weightGrams: number,
): number {
  const kilograms = Math.max(1, Math.ceil(weightGrams / 1000))
  return method.basePrice + method.pricePerKg * (kilograms - 1)
}

/** Why a voucher can't be used, or null when it can */
export function voucherProblem(
  voucher: Voucher | undefined,
  subtotal: number,
  now = new Date(),
): string | null {
  if (!voucher?.active) return "Kode voucher ini tidak ada"
  if (voucher.startsAt && voucher.startsAt > now) {
    return "Voucher ini belum berlaku"
  }
  if (voucher.endsAt && voucher.endsAt <= now)
    return "Voucher ini sudah kedaluwarsa"
  if (voucher.usageLimit !== null && voucher.usedCount >= voucher.usageLimit) {
    return "Voucher ini sudah habis terpakai"
  }
  if (subtotal < voucher.minSubtotal) {
    return `Voucher ini berlaku untuk belanja minimal ${formatRupiah(voucher.minSubtotal)}`
  }
  return null
}

export function voucherDiscount(
  voucher: Pick<Voucher, "type" | "value" | "maxDiscount">,
  subtotal: number,
  shipping: number,
): number {
  switch (voucher.type) {
    case "percent": {
      const discount = Math.floor((subtotal * voucher.value) / 100)
      return Math.min(discount, voucher.maxDiscount ?? discount, subtotal)
    }
    case "fixed":
      return Math.min(voucher.value, subtotal)
    case "free_shipping":
      return shipping
  }
}

/** Rp135.000, without the space that Intl's currency style puts in */
export function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat("id-ID").format(amount)}`
}
