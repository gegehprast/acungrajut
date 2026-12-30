import type { ErrorCode } from "@/config/constants"
import { ERROR_CODES } from "@/config/constants"

/** Base application error. `message` is safe to show to the client. */
export class AppError extends Error {
  public constructor(
    message: string,
    public readonly code: ErrorCode,
    public readonly statusCode = 500,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = this.constructor.name
  }
}

export class ValidationError extends AppError {
  public constructor(message: string, details?: unknown) {
    super(message, ERROR_CODES.VALIDATION_ERROR, 400, details)
  }
}

export class AuthRequiredError extends AppError {
  public constructor(message = "Silakan masuk untuk melanjutkan") {
    super(message, ERROR_CODES.AUTH_REQUIRED, 401)
  }
}

export class InvalidCredentialsError extends AppError {
  public constructor(message = "Nomor WhatsApp atau kata sandi salah") {
    super(message, ERROR_CODES.INVALID_CREDENTIALS, 401)
  }
}

export class InvalidTokenError extends AppError {
  public constructor(
    message = "Tautan ini tidak berlaku atau sudah kedaluwarsa",
  ) {
    super(message, ERROR_CODES.TOKEN_INVALID, 400)
  }
}

export class ForbiddenError extends AppError {
  public constructor(message = "Anda tidak punya akses untuk ini") {
    super(message, ERROR_CODES.FORBIDDEN, 403)
  }
}

export class NotFoundError extends AppError {
  public constructor(message = "Tidak ditemukan") {
    super(message, ERROR_CODES.NOT_FOUND, 404)
  }
}

export class ConflictError extends AppError {
  public constructor(message: string, details?: unknown) {
    super(message, ERROR_CODES.CONFLICT, 409, details)
  }
}

export class RateLimitError extends AppError {
  public constructor(public readonly retryAfter: number) {
    super(
      "Terlalu banyak percobaan. Silakan tunggu sebentar lalu coba lagi.",
      ERROR_CODES.RATE_LIMIT_EXCEEDED,
      429,
    )
  }
}

export class DatabaseError extends AppError {
  public constructor() {
    super("Terjadi kesalahan di sistem kami", ERROR_CODES.DATABASE_ERROR, 500)
  }
}
