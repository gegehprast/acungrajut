import { asc, eq } from "drizzle-orm"
import { config } from "@/config"
import { logger } from "@/core/logger"
import { enqueueEmail } from "@/core/queue"
import { db } from "@/db/client"
import { bankAccounts, type Order, orderItems } from "@/db/schemas"
import { getStoreSettings } from "./content.service"
import { formatRupiah } from "./pricing"

type OrderEmail =
  | "placed"
  | "paid"
  | "shipped"
  | "payment_rejected"
  | "cancelled"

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
    .map(({ bank, number, holder }) => `  ${bank} ${number} (${holder})`)
    .join("\n")
  const deadline = order.expiresAt
    ? ` sebelum ${formatDeadline(order.expiresAt)}`
    : ""
  return `Silakan transfer ${formatRupiah(order.total)}${deadline} ke:

${list}

Setelah itu, unggah bukti pembayaran di halaman pesanan.`
}

/** Queue a status email. Never throws: the order itself is already saved. */
export async function sendOrderEmail(
  order: Order,
  kind: OrderEmail,
  reason = "",
): Promise<void> {
  try {
    const link = `${config.APP_URL}/orders/${order.number}?key=${order.accessKey}`
    const why = reason ? `\n\n${reason}` : ""

    const content: Record<
      OrderEmail,
      () => Promise<{ subject: string; body: string }>
    > = {
      placed: async () => ({
        subject: `Pesanan ${order.number} kami terima`,
        body: `Terima kasih atas pesanan Anda!\n\n${
          order.status === "pending_payment"
            ? await paymentInstructions(order)
            : "Tidak ada yang perlu dibayar. Pesanan Anda sedang kami siapkan."
        }`,
      }),
      paid: async () => ({
        subject: `Pembayaran untuk pesanan ${order.number} diterima`,
        body: "Pembayaran Anda sudah kami terima dan pesanan Anda mulai kami kerjakan.",
      }),
      shipped: async () => ({
        subject: `Pesanan ${order.number} sedang dikirim`,
        body: `Pesanan Anda sudah dikirim lewat ${order.shippingMethod}.${
          order.trackingNumber ? `\n\nNomor resi: ${order.trackingNumber}` : ""
        }`,
      }),
      payment_rejected: async () => ({
        subject: `Mohon periksa pembayaran pesanan ${order.number}`,
        body: `Kami belum bisa mencocokkan bukti pembayaran Anda.${why}\n\n${await paymentInstructions(order)}`,
      }),
      cancelled: async () => ({
        subject: `Pesanan ${order.number} dibatalkan`,
        body: `Pesanan Anda dibatalkan.${why}`,
      }),
    }

    const { subject, body } = await content[kind]()
    const settings = await getStoreSettings()
    await enqueueEmail({
      to: order.email,
      subject,
      text: `Halo ${order.recipient},\n\n${body}\n\nLihat pesanan Anda: ${link}\n\n${settings.storeName}`,
    })

    if (kind === "placed" && settings.email) {
      const items = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, order.id))
      const lines = items.map((item) => {
        const variant = item.variantName ? ` (${item.variantName})` : ""
        return `  ${item.quantity} x ${item.productName}${variant}`
      })
      await enqueueEmail({
        to: settings.email,
        subject: `Pesanan baru ${order.number}: ${formatRupiah(order.total)}`,
        text: `${order.recipient} memesan:\n\n${lines.join("\n")}\n\n${config.APP_URL}/admin/orders/${order.number}`,
      })
    }
  } catch (error) {
    logger.error("Could not prepare order email", {
      order: order.number,
      kind,
      error,
    })
  }
}
