// Auto-generated WebSocket types
// Do not edit manually

/* eslint-disable */
/* prettier-ignore */

/**
 * WebSocket Type Definitions
 * 
 * This file contains auto-generated types for WebSocket communication.
 * Both client->server and server->client message types are generated from Zod schemas.
 * 
 * Usage:
 * ```typescript
 * import { WsChatWebSocket } from './websocket-types'
 * 
 * // Client->server messages (auto-generated from .on() handlers)
 * const clientMessage: WsChatWebSocket.ClientMessage = {
 *   type: 'join',
 *   data: { roomId: 'room-123' }
 * }
 * 
 * // Server->client messages (auto-generated from .serverMessages() schema)
 * ws.onmessage = (event) => {
 *   const serverMessage: WsChatWebSocket.ServerMessage = JSON.parse(event.data)
 *   // Handle message with full type safety
 * }
 * ```
 */

/**
 * WebSocket route: /ws/admin
 */
export namespace WsAdminWebSocket {
  export type ClientMessage =
    | { type: "ping"; data: {

  } }

  export type ServerMessage = {
  type: "order_created"
  orderNumber: string
  total: number
} | {
  type: "payment_submitted"
  orderNumber: string
} | {
  type: "order_updated"
  orderNumber: string
} | {
  type: "message_received"
  name: string
} | {
  type: "custom_request"
  number: string
  name: string
} | {
  type: "pong"
}
}
