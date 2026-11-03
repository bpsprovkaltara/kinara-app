/**
 * Modul: Composition: auth.ts
 * Tanggung jawab: Wiring adapter auth (composition root).
 */
import type { PasswordHasher } from '@/core/ports/PasswordHasher';
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';

/** Hasher kata sandi produksi (bcrypt cost 10). */
export function resolvePasswordHasher(): PasswordHasher {
  return new BunPasswordHasher();
}
