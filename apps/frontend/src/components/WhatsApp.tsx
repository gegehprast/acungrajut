import type { ReactNode } from "react"
import { useStorefront } from "@/lib/hooks"
import { whatsappLink } from "@/lib/whatsapp"
import { Icon } from "./icons"
import { type ButtonStyle, buttonClass } from "./ui"

/** Opens a chat with the message already written */
export function WhatsAppButton({
  phone,
  text,
  children,
  className = "",
  ...style
}: ButtonStyle & {
  phone: string
  text?: string
  children: ReactNode
  className?: string
}) {
  return (
    <a
      href={whatsappLink(phone, text)}
      target="_blank"
      rel="noreferrer"
      className={`${buttonClass(style)} ${className}`}
    >
      <Icon name="chat" />
      {children}
    </a>
  )
}

/** Asks the customer to tell the shop. Hidden until the shop has a number. */
export function ShopChat({
  text,
  button,
  children,
}: {
  text: string
  button: string
  children: ReactNode
}) {
  const phone = useStorefront().data?.store.whatsapp
  if (!phone) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-xl bg-blush p-6">
      <p className="max-w-prose flex-1 basis-72 text-lg">{children}</p>
      <WhatsAppButton phone={phone} text={text}>
        {button}
      </WhatsAppButton>
    </div>
  )
}
