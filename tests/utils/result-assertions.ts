/**
 * Assertion Result untuk test: gagal bila cabang salah, lalu mempersempit tipe
 * sehingga `expect` berikutnya tidak perlu dibungkus `if` (aturan lint no-conditional-expect).
 */
import { expect } from 'bun:test';
import type { Err, Ok, Result } from '@/shared-kernel/result';

export function assertOk<T, E>(result: Result<T, E>): asserts result is Ok<T> {
  expect(result.ok, `diharapkan ok, didapat error ${JSON.stringify(!result.ok && result.error)}`).toBe(true);
}

export function assertErr<T, E>(result: Result<T, E>): asserts result is Err<E> {
  expect(result.ok, 'diharapkan error, didapat ok').toBe(false);
}
