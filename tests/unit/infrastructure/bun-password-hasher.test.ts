import { describe, expect, it } from 'bun:test';
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';

// Adapter asli di bawah Bun (project unit, `bun --bun`), bukan mock; cost 4 agar cepat.
const hasher = new BunPasswordHasher(4);

// Dibuat dengan bcryptjs 2.4.3 (cost 10) sebelum migrasi ke Bun.password.
const long = 'a'.repeat(80);
const fixtures = [
  ['Pegawai123!', '$2a$10$l0u2DEcRWFzHQLJHrleziu3.4DMuqhz86qmASqSKq0qkeB4V1FaEy'],
  ['kata sandi ünïcödé 🔐', '$2a$10$yyPvlP4eHvTZQ1bbLKy2yOiOWKs5AjRJqPMbgMF6SRXnVuI1JZAga'],
  [long, '$2a$10$.QgH/ZVhCfGGYPtUYUJ5rOp0zJiMFH1LZxk9TNT4Z3i2ruph2vdhy'],
] as const;

describe('BunPasswordHasher', () => {
  it.each(fixtures)('memverifikasi hash bcryptjs lama untuk %j', async (password, hash) => {
    await expect(hasher.verify(password, hash)).resolves.toBe(true);
    await expect(hasher.verify('salah', hash)).resolves.toBe(false);
  });

  it('hanya 72 byte pertama yang dihitung, seperti bcryptjs', async () => {
    const hash = fixtures[2][1];
    await expect(hasher.verify('a'.repeat(72), hash)).resolves.toBe(true);
    await expect(hasher.verify('a'.repeat(71), hash)).resolves.toBe(false);
  });

  it('hash baru berformat bcrypt dan terverifikasi', async () => {
    const hash = await hasher.hash('rahasia');
    expect(hash).toMatch(/^\$2[ab]\$04\$/);
    await expect(hasher.verify('rahasia', hash)).resolves.toBe(true);
    await expect(hasher.verify('rahasia salah', hash)).resolves.toBe(false);
  });

  it('cost default 10, sama dengan hash bcryptjs lama', async () => {
    expect(await new BunPasswordHasher().hash('rahasia')).toMatch(/^\$2[ab]\$10\$/);
  });
});
