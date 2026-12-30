import { err, ok, type Result } from "@bunkit/result"
import { AppError, ConflictError, DatabaseError } from "@/core/errors"
import { logger } from "@/core/logger"

/** Find the Postgres SQLSTATE in an error, through Drizzle's wrapper */
function sqlState(error: unknown): string | undefined {
  let current: unknown = error
  while (current instanceof Error) {
    const { errno } = current as Error & { errno?: unknown }
    if (typeof errno === "string" && /^[0-9A-Z]{5}$/.test(errno)) return errno
    current = current.cause
  }
  return undefined
}

/**
 * Run a service operation and turn the outcome into a Result.
 *
 * Inside the callback, throw an AppError to stop: this is what makes a
 * surrounding database transaction roll back. Anything else that is thrown is
 * logged and reported to the caller as a generic error.
 */
export async function attempt<T>(
  operation: string,
  fn: () => Promise<T>,
): Promise<Result<T, AppError>> {
  try {
    return ok(await fn())
  } catch (error) {
    if (error instanceof AppError) return err(error)

    const state = sqlState(error)
    if (state === "23505") {
      return err(new ConflictError("Nilai ini sudah dipakai"))
    }
    if (state === "23503") {
      return err(
        new ConflictError(
          "Ini masih dipakai di tempat lain, atau sudah tidak ada",
        ),
      )
    }

    logger.error(`Operation failed: ${operation}`, {
      error,
      cause: error instanceof Error ? String(error.cause) : undefined,
    })
    return err(new DatabaseError())
  }
}
