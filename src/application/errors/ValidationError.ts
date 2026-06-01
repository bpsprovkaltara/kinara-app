/**
 * Modul: Error: ValidationError.ts
 * Tanggung jawab: Error terketik application layer.
 */

import { AppError } from "./AppError";

export class ValidationError extends AppError {
  constructor(message = "Validation failed", details?: unknown) {
    super("VALIDATION_ERROR", message, details);
    this.name = "ValidationError";
  }
}
