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
  public constructor(message = "Please sign in to continue") {
    super(message, ERROR_CODES.AUTH_REQUIRED, 401)
  }
}

export class InvalidCredentialsError extends AppError {
  public constructor(message = "Wrong email or password") {
    super(message, ERROR_CODES.INVALID_CREDENTIALS, 401)
  }
}

export class InvalidTokenError extends AppError {
  public constructor(message = "This link is invalid or has expired") {
    super(message, ERROR_CODES.TOKEN_INVALID, 400)
  }
}

export class ForbiddenError extends AppError {
  public constructor(message = "You are not allowed to do this") {
    super(message, ERROR_CODES.FORBIDDEN, 403)
  }
}

export class NotFoundError extends AppError {
  public constructor(message = "Not found") {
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
      "Too many attempts. Please wait a moment and try again.",
      ERROR_CODES.RATE_LIMIT_EXCEEDED,
      429,
    )
  }
}

export class DatabaseError extends AppError {
  public constructor() {
    super("Something went wrong on our side", ERROR_CODES.DATABASE_ERROR, 500)
  }
}
