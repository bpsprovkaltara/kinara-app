/**
 * Port hash kata sandi. Core dan aplikasi bergantung pada port ini, bukan pada
 * API runtime, agar inti tetap bisa dijalankan di luar Bun (TESTING.md §2a).
 */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}
