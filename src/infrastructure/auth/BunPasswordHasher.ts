/**
 * Adapter infrastruktur PasswordHasher di atas Bun.password (bcrypt); satu-satunya
 * tempat API `Bun.*` dipakai di `src/`. Hash bcryptjs sebelum migrasi tetap valid.
 */
import type { PasswordHasher } from '@/core/ports/PasswordHasher';

const SALT_ROUNDS = 10;
// bcrypt hanya membaca 72 byte pertama, sedangkan Bun mem-pre-hash input yang
// lebih panjang; potong ke 72 byte supaya hasilnya sama dengan bcryptjs.
const BCRYPT_MAX_BYTES = 72;

function bcryptInput(password: string): Uint8Array {
  return new TextEncoder().encode(password).subarray(0, BCRYPT_MAX_BYTES);
}

/** Hash dan verifikasi bcrypt via `Bun.password`; cost default 10, sama dengan hash lama. */
export class BunPasswordHasher implements PasswordHasher {
  constructor(private readonly cost = SALT_ROUNDS) {}

  hash(password: string): Promise<string> {
    return Bun.password.hash(bcryptInput(password), { algorithm: 'bcrypt', cost: this.cost });
  }

  verify(password: string, hash: string): Promise<boolean> {
    return Bun.password.verify(bcryptInput(password), hash);
  }
}
