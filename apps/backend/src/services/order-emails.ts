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
  return `${new Intl.DateTimeFormat("en-GB", {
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
    ? ` before ${formatDeadline(order.expiresAt)}`
    : ""
  return `Please transfer ${formatRupiah(order.total)}${deadline} to:

${list}

Then upload your payment proof on the order page.`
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
        subject: `Order ${order.number} received`,
        body: `Thank you for your order!\n\n${
          order.status === "pending_payment"
            ? await paymentInstructions(order)
            : "Nothing to pay, we are getting it ready for you."
        }`,
      }),
      paid: async () => ({
        subject: `Payment received for order ${order.number}`,
        body: "We have received your payment and are getting your order ready.",
      }),
      shipped: async () => ({
        subject: `Order ${order.number} is on its way`,
        body: `Your order was handed to ${order.shippingMethod}.${
          order.trackingNumber
            ? `\n\nTracking number: ${order.trackingNumber}`
            : ""
        }`,
      }),
      payment_rejected: async () => ({
        subject: `Please check your payment for order ${order.number}`,
        body: `We could not match your payment proof.${why}\n\n${await paymentInstructions(order)}`,
      }),
      cancelled: async () => ({
        subject: `Order ${order.number} was cancelled`,
        body: `Your order was cancelled.${why}`,
      }),
    }

    const { subject, body } = await content[kind]()
    const settings = await getStoreSettings()
    await enqueueEmail({
      to: order.email,
      subject,
      text: `Hi ${order.recipient},\n\n${body}\n\nView your order: ${link}\n\n${settings.storeName}`,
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
        subject: `New order ${order.number}: ${formatRupiah(order.total)}`,
        text: `${order.recipient} ordered:\n\n${lines.join("\n")}\n\n${config.APP_URL}/admin/orders/${order.number}`,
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
