/**
 * Modul: Error: AuthorizationError.ts
 * Tanggung jawab: Error terketik application layer.
 */

import { AppError } from "./AppError";

export class AuthorizationError extends AppError {
  constructor(message = "Forbidden", details?: unknown) {
    super("AUTHORIZATION_ERROR", message, details);
    this.name = "AuthorizationError";
  }
}
