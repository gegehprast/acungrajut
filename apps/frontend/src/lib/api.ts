import { QueryClient } from "@tanstack/react-query"
import createClient from "openapi-fetch"
import type { components, paths } from "@/generated/openapi"

export type Schemas = components["schemas"]

/** The API is always on the same origin: through nginx, or Vite's proxy */
export const api = createClient<paths>({ baseUrl: "/" })

export class ApiError extends Error {
  public readonly status: number
  /** Messages by field name, from a failed validation */
  public readonly fields: Record<string, string>

  public constructor(
    message: string,
    status: number,
    fields: Record<string, string> = {},
  ) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.fields = fields
  }
}

function toApiError(body: unknown, status: number): ApiError {
  const { message, details } = (body ?? {}) as {
    message?: string
    details?: Array<{ field: string; message: string }>
  }
  if (Array.isArray(details)) {
    const fields = Object.fromEntries(
      details.map((detail) => [detail.field, detail.message]),
    )
    return new ApiError("Silakan periksa isian yang ditandai", status, fields)
  }
  if (status === 413) return new ApiError("Berkas ini terlalu besar", status)
  return new ApiError(
    message ?? "Terjadi kesalahan. Silakan coba lagi.",
    status,
  )
}

/** Get the data out of an openapi-fetch call, or throw an ApiError */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result: Awaited<typeof call>
  try {
    result = await call
  } catch {
    throw new ApiError("Tidak bisa terhubung ke toko. Periksa koneksi Anda.", 0)
  }
  if (!result.response.ok || result.data === undefined) {
    throw toApiError(result.error, result.response.status)
  }
  return result.data
}

/** File uploads are multipart, which openapi-fetch can't type */
export async function uploadFile<T>(path: string, file: File): Promise<T> {
  const form = new FormData()
  form.set("file", file)
  let response: Response
  try {
    response = await fetch(path, { method: "POST", body: form })
  } catch {
    throw new ApiError("Tidak bisa terhubung ke toko. Periksa koneksi Anda.", 0)
  }
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) throw toApiError(body, response.status)
  return body as T
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Retrying a 4xx can't help
      retry: (count, error) =>
        count < 2 &&
        !(
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500
        ),
    },
  },
})
