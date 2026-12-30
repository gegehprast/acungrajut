import { useSyncExternalStore } from "react"

export interface Toast {
  id: number
  message: string
  tone: "success" | "error"
}

let toasts: Toast[] = []
let nextId = 1
const listeners = new Set<() => void>()

function update(next: Toast[]) {
  toasts = next
  for (const listener of listeners) listener()
}

export function dismissToast(id: number) {
  update(toasts.filter((toast) => toast.id !== id))
}

export function showToast(message: string, tone: Toast["tone"] = "success") {
  const id = nextId++
  update([...toasts.slice(-2), { id, message, tone }])
  setTimeout(() => dismissToast(id), tone === "error" ? 7000 : 4000)
}

export const showError = (error: unknown) =>
  showToast(
    error instanceof Error ? error.message : "Something went wrong",
    "error",
  )

export const useToasts = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => toasts,
  )
