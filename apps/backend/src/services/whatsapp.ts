import { asc } from "drizzle-orm"
import { config } from "@/config"
import { db } from "@/db/client"
import {
  bankAccounts,
  type CustomRequest,
  type Order,
  type OrderStatus,
} from "@/db/schemas"
import { getStoreSettings } from "./content.service"
import { formatRupiah } from "./pricing"

/**
 * Ready-written messages for staff to send to customers. Nothing is sent from
 * here: the admin panel opens them in WhatsApp.
 */

function formatDeadline(date: Date): string {
  return `${new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date)} WIB`
}

async function paymentInstructions(order: Order): Promise<string> {
  const accounts = await db
    .select()
    .from(bankAccounts)
    .orderBy(asc(bankAccounts.position))
  const list = accounts
    .map(({ bank, number, holder }) => `${bank} ${number} (${holder})`)
    .join("\n")
  const deadline = order.expiresAt
    ? ` sebelum ${formatDeadline(order.expiresAt)}`
    : ""
  return `Silakan transfer *${formatRupiah(order.total)}*${deadline} ke:\n\n${list}\n\nSetelah itu, unggah bukti pembayaran di halaman pesanan.`
}

async function orderNews(
  order: Order,
  events: Array<{ status: OrderStatus; note: string }>,
): Promise<string> {
  const last = events.at(-1)
  // The first note only says that the order was placed
  const note = events.length > 1 && last?.note ? `\n\n${last.note}` : ""
  const number = `*${order.number}*`
  switch (order.status) {
    case "pending_payment":
      return events.length > 1
        ? `Kami belum bisa mencocokkan bukti pembayaran untuk pesanan ${number}.${note}\n\n${await paymentInstructions(order)}`
        : `Terima kasih, pesanan ${number} sudah kami terima.\n\n${await paymentInstructions(order)}`
    case "payment_review":
      return `Bukti pembayaran untuk pesanan ${number} sudah kami terima dan sedang kami periksa.`
    case "processing":
      return `Pembayaran untuk pesanan ${number} sudah kami terima. Pesanan Anda mulai kami kerjakan.${note}`
    case "shipped": {
      const tracking = order.trackingNumber
        ? `\n\nNomor resi: ${order.trackingNumber}`
        : ""
      return `Pesanan ${number} sudah dikirim lewat ${order.shippingMethod}.${tracking}${note}`
    }
    case "completed":
      return `Pesanan ${number} sudah selesai. Terima kasih, semoga Anda suka rajutannya!`
    case "cancelled":
      return `Pesanan ${number} dibatalkan.${note}`
  }
}

const letter = async (name: string, body: string, link: string) => {
  const { storeName } = await getStoreSettings()
  return `Halo ${name},\n\n${body}\n\n${link}\n\n${storeName}`
}

export async function orderMessage(
  order: Order,
  events: Array<{ status: OrderStatus; note: string }>,
): Promise<string> {
  return letter(
    order.recipient,
    await orderNews(order, events),
    `Lihat pesanan Anda: ${config.APP_URL}/orders/${order.number}?key=${order.accessKey}`,
  )
}

export function requestMessage(request: CustomRequest): Promise<string> {
  const number = `*${request.number}*`
  const note = request.shopNote ? `\n\n${request.shopNote}` : ""
  const lines = request.quote.map(
    ({ title, quantity, price }) =>
      `*${title}*\n${quantity} x ${formatRupiah(price)}`,
  )
  const subtotal = request.quote.reduce(
    (sum, { quantity, price }) => sum + quantity * price,
    0,
  )
  const body = {
    new: `Terima kasih, permintaan custom ${number} sudah kami terima. Kami pelajari dulu, lalu kami kirimkan penawaran harganya.`,
    quoted: `Kami bisa membuatkan permintaan ${number} untuk Anda:\n\n${lines.join("\n\n")}\n\nTotal ${formatRupiah(subtotal)}, belum termasuk ongkos kirim.${note}\n\nBuka halaman permintaan Anda untuk menyetujui harga ini dan memesan.`,
    ordered: `Terima kasih, penawaran untuk permintaan ${number} sudah Anda setujui.`,
    declined: `Mohon maaf, kami belum bisa mengerjakan permintaan ${number}.${note}`,
    cancelled: `Permintaan ${number} sudah dibatalkan.`,
  }[request.status]
  return letter(
    request.name,
    body,
    `Lihat permintaan Anda: ${config.APP_URL}/custom/${request.number}?key=${request.accessKey}`,
  )
}
