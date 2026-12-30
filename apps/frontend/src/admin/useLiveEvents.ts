import { useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"
import type { WsAdminWebSocket } from "@/generated/websocket-types"
import { formatPrice } from "@/lib/format"
import { showToast } from "@/lib/toast"

const listOf = {
  order_created: "orders",
  payment_submitted: "orders",
  order_updated: "orders",
  custom_request: "custom",
  message_received: "messages",
}

/** Shows new orders, payments and messages without reloading */
export function useLiveEvents() {
  const client = useQueryClient()

  useEffect(() => {
    let socket: WebSocket
    let retry: ReturnType<typeof setTimeout>
    let attempts = 0
    let stopped = false

    function handle(event: WsAdminWebSocket.ServerMessage) {
      switch (event.type) {
        case "pong":
          return
        case "order_created":
          showToast(
            `Pesanan baru ${event.orderNumber}: ${formatPrice(event.total)}`,
          )
          break
        case "payment_submitted":
          showToast(`Bukti pembayaran untuk ${event.orderNumber}`)
          break
        case "custom_request":
          showToast(`Permintaan custom baru dari ${event.name}`)
          break
        case "message_received":
          showToast(`Pesan baru dari ${event.name}`)
          break
      }
      client.invalidateQueries({ queryKey: ["admin", "dashboard"] })
      client.invalidateQueries({ queryKey: ["admin", listOf[event.type]] })
    }

    function connect() {
      const protocol = location.protocol === "https:" ? "wss" : "ws"
      socket = new WebSocket(`${protocol}://${location.host}/ws/admin`)
      socket.onopen = () => {
        // Catch up on what happened while disconnected
        if (attempts > 0) client.invalidateQueries({ queryKey: ["admin"] })
        attempts = 0
      }
      socket.onmessage = (message) =>
        handle(JSON.parse(message.data) as WsAdminWebSocket.ServerMessage)
      socket.onclose = () => {
        if (stopped) return
        attempts++
        retry = setTimeout(connect, Math.min(30_000, 1000 * 2 ** attempts))
      }
    }

    connect()
    const ping = setInterval(() => {
      if (socket.readyState !== WebSocket.OPEN) return
      const message: WsAdminWebSocket.ClientMessage = { type: "ping", data: {} }
      socket.send(JSON.stringify(message))
    }, 45_000)

    return () => {
      stopped = true
      clearTimeout(retry)
      clearInterval(ping)
      socket.close()
    }
  }, [client])
}
