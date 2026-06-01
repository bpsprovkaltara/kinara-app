/**
 * Modul: Error: ConflictError.ts
 * Tanggung jawab: Error terketik application layer.
 */

import { AppError } from "./AppError";

export class ConflictError extends AppError {
  constructor(message = "Conflict", details?: unknown) {
    super("CONFLICT", message, details);
    this.name = "ConflictError";
  }
}
