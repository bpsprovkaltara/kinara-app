import type { AppError } from "@/application/errors/AppError";
import type { Result } from "@/shared-kernel/result";

/**
 * Jembatani Result use case ke wrapper HTTP throw-based.
 * Route memanggil helper ini di bawah `withErrorMapping` agar error domain
 * tetap dipetakan konsisten oleh adapter HTTP.
 */
export function unwrap<T>(result: Result<T, AppError>): T {
  if (!result.ok) throw result.error;
  return result.value;
}
