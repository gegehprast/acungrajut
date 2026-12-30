import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"
import { api, unwrap } from "./api"

export const useStorefront = () =>
  useQuery({
    queryKey: ["storefront"],
    queryFn: () => unwrap(api.GET("/api/storefront")),
    staleTime: 5 * 60_000,
  })

export const useSession = () =>
  useQuery({
    queryKey: ["session"],
    queryFn: () => unwrap(api.GET("/api/auth/session")),
    staleTime: 5 * 60_000,
  })

export const useCart = () =>
  useQuery({
    queryKey: ["cart"],
    queryFn: () => unwrap(api.GET("/api/cart")),
  })

type CartChange =
  | { type: "add"; variantId: string; quantity: number }
  | { type: "set"; variantId: string; quantity: number }
  | { type: "remove"; variantId: string }

export function useCartChange() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (change: CartChange) => {
      const params = { path: { id: change.variantId } }
      switch (change.type) {
        case "add": {
          const { variantId, quantity } = change
          return unwrap(
            api.POST("/api/cart/items", { body: { variantId, quantity } }),
          )
        }
        case "set":
          return unwrap(
            api.PUT("/api/cart/items/{id}", {
              params,
              body: { quantity: change.quantity },
            }),
          )
        case "remove":
          return unwrap(api.DELETE("/api/cart/items/{id}", { params }))
      }
    },
    onSuccess: (cart) => client.setQueryData(["cart"], cart),
  })
}

export function useLogout() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => unwrap(api.POST("/api/auth/logout")),
    // Everything cached may belong to the user who just left
    onSuccess: () => client.resetQueries(),
  })
}

export function useTitle(title: string | undefined) {
  const { data } = useStorefront()
  const storeName = data?.store.storeName ?? "Acung Rajut"
  useEffect(() => {
    if (title === undefined) return
    document.title = title ? `${title} · ${storeName}` : storeName
  }, [title, storeName])
}
