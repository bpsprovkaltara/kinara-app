/**
 * Modul: Error: NotFoundError.ts
 * Tanggung jawab: Error terketik application layer.
 */

import { AppError } from "./AppError";

export class NotFoundError extends AppError {
  constructor(message = "Resource not found", details?: unknown) {
    super("NOT_FOUND", message, details);
    this.name = "NotFoundError";
  }
}
