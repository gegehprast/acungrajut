/**
 * Any way of writing a phone number, as WhatsApp links want it: digits with
 * the country code. Numbers without one are Indonesian.
 */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (phone.trim().startsWith("+")) return digits.replace(/^620/, "62")
  if (digits.startsWith("0")) return `62${digits.replace(/^0+/, "")}`
  if (digits.startsWith("8")) return `62${digits}`
  return digits.replace(/^620/, "62")
}
