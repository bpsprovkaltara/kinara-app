/**
 * Modul: Core errors: domain-error.ts
 * Tanggung jawab: Hierarki error domain terketik. Layer core — tidak boleh
 *   bergantung pada framework. Setiap subclass membawa `.code` stabil yang
 *   dipetakan ke status HTTP oleh interface-adapters.
 */

export type DomainErrorCode =
  | "VALIDATION_ERROR"
  | "AUTHENTICATION_ERROR"
  | "AUTHORIZATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "APPLICATION_ERROR";

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly details?: unknown;

  constructor(code: DomainErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends DomainError {
  constructor(message = "Validation failed", details?: unknown) {
    super("VALIDATION_ERROR", message, details);
    this.name = "ValidationError";
  }
}

export class AuthorizationError extends DomainError {
  constructor(message = "Forbidden", details?: unknown) {
    super("AUTHORIZATION_ERROR", message, details);
    this.name = "AuthorizationError";
  }
}

export class NotFoundError extends DomainError {
  constructor(message = "Resource not found", details?: unknown) {
    super("NOT_FOUND", message, details);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends DomainError {
  constructor(message = "Conflict", details?: unknown) {
    super("CONFLICT", message, details);
    this.name = "ConflictError";
  }
}

/**
 * Mengklasifikasikan pesan kegagalan use case lama ke hierarki DomainError.
 * Helper ini menjaga codemod Result tetap konsisten; use case baru tetap boleh
 * memakai subclass spesifik langsung saat jenis error sudah jelas.
 */
export function domainErrorFromMessage(message: string): DomainError {
  const normalized = message.toLowerCase();

  if (normalized.includes("tidak ditemukan") || normalized.includes("not found")) {
    return new NotFoundError(message);
  }

  if (
    normalized.includes("tidak berhak") ||
    normalized.includes("tidak berwenang") ||
    normalized.includes("forbidden") ||
    normalized.includes("unauthorized") ||
    normalized.includes("hanya ketua")
  ) {
    return new AuthorizationError(message);
  }

  if (
    normalized.includes("sudah ada") ||
    normalized.includes("sudah digunakan") ||
    normalized.includes("sudah dipakai") ||
    normalized.includes("already exists") ||
    normalized.includes("duplicate")
  ) {
    return new ConflictError(message);
  }

  return new ValidationError(message);
}

/** Membungkus exception tak terduga agar boundary HTTP mendapat kode stabil. */
export function unexpectedDomainError(error: unknown, fallbackMessage: string): DomainError {
  const message = error instanceof Error ? error.message : fallbackMessage;
  return new DomainError("APPLICATION_ERROR", message);
}

/** Alias historis — use case lama memakai AppError; sama dengan DomainError. */
export { DomainError as AppError };
export type { DomainErrorCode as AppErrorCode };
