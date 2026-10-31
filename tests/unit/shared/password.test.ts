import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '@/shared/utils/password';

// Dibuat dengan bcryptjs 2.4.3 (cost 10) sebelum migrasi ke Bun.password.
const long = 'a'.repeat(80);
const fixtures = [
  ['Pegawai123!', '$2a$10$l0u2DEcRWFzHQLJHrleziu3.4DMuqhz86qmASqSKq0qkeB4V1FaEy'],
  ['kata sandi ünïcödé 🔐', '$2a$10$yyPvlP4eHvTZQ1bbLKy2yOiOWKs5AjRJqPMbgMF6SRXnVuI1JZAga'],
  [long, '$2a$10$.QgH/ZVhCfGGYPtUYUJ5rOp0zJiMFH1LZxk9TNT4Z3i2ruph2vdhy'],
] as const;

describe('password', () => {
  it.each(fixtures)('memverifikasi hash bcryptjs lama untuk %j', async (password, hash) => {
    await expect(verifyPassword(password, hash)).resolves.toBe(true);
    await expect(verifyPassword('salah', hash)).resolves.toBe(false);
  });

  it('hanya 72 byte pertama yang dihitung, seperti bcryptjs', async () => {
    const hash = fixtures[2][1];
    await expect(verifyPassword('a'.repeat(72), hash)).resolves.toBe(true);
    await expect(verifyPassword('a'.repeat(71), hash)).resolves.toBe(false);
  });

  it('hash baru berformat bcrypt dan terverifikasi', async () => {
    const hash = await hashPassword('rahasia', 4);
    expect(hash).toMatch(/^\$2[ab]\$04\$/);
    await expect(verifyPassword('rahasia', hash)).resolves.toBe(true);
  });
});
