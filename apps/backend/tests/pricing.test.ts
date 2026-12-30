import { describe, expect, test } from "bun:test"
import type { Voucher } from "@/db/schemas"
import {
  shippingCost,
  voucherDiscount,
  voucherProblem,
} from "@/services/pricing"

const voucher: Voucher = {
  id: "v",
  code: "TEST",
  type: "percent",
  value: 10,
  minSubtotal: 0,
  maxDiscount: null,
  usageLimit: null,
  usedCount: 0,
  startsAt: null,
  endsAt: null,
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
}

describe("shippingCost", () => {
  const method = { basePrice: 15_000, pricePerKg: 10_000 }

  test.each([
    [0, 15_000],
    [1000, 15_000],
    [1001, 25_000],
    [3000, 35_000],
  ])("%d g costs %d", (weight, expected) => {
    expect(shippingCost(method, weight)).toBe(expected)
  })
})

describe("voucherDiscount", () => {
  test("percent is rounded down and capped", () => {
    expect(voucherDiscount(voucher, 99_999, 0)).toBe(9_999)
    expect(voucherDiscount({ ...voucher, maxDiscount: 5_000 }, 99_999, 0)).toBe(
      5_000,
    )
  })

  test("fixed never exceeds the subtotal", () => {
    const fixed = { ...voucher, type: "fixed" as const, value: 50_000 }
    expect(voucherDiscount(fixed, 30_000, 15_000)).toBe(30_000)
  })

  test("free shipping removes exactly the shipping cost", () => {
    const free = { ...voucher, type: "free_shipping" as const }
    expect(voucherDiscount(free, 30_000, 15_000)).toBe(15_000)
  })
})

describe("voucherProblem", () => {
  const now = new Date("2026-01-10T00:00:00Z")
  const before = new Date("2026-01-01T00:00:00Z")
  const after = new Date("2026-02-01T00:00:00Z")

  test("accepts a valid voucher", () => {
    expect(voucherProblem(voucher, 1, now)).toBeNull()
    expect(
      voucherProblem({ ...voucher, startsAt: before, endsAt: after }, 1, now),
    ).toBeNull()
  })

  test.each([
    ["unknown", undefined],
    ["inactive", { ...voucher, active: false }],
    ["not started", { ...voucher, startsAt: after }],
    ["ended", { ...voucher, endsAt: before }],
    ["used up", { ...voucher, usageLimit: 2, usedCount: 2 }],
    ["below minimum", { ...voucher, minSubtotal: 1_001 }],
  ])("rejects: %s", (_name, value) => {
    expect(voucherProblem(value, 1_000, now)).toBeString()
  })
})
