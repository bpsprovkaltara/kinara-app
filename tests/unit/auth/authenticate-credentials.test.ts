import { describe, expect, it, vi } from 'bun:test';
import type { PasswordHasher } from '@/core/ports/PasswordHasher';
import { authenticateCredentials as authenticate } from '@/core/use-cases/auth/AuthenticateCredentials';

// Use case diuji lewat port; adapter bcrypt asli diuji di bun-password-hasher.test.ts.
const passwordHasher: PasswordHasher = {
  hash: async (password) => `hash:${password}`,
  verify: async (password, hash) => hash === `hash:${password}`,
};
const passwordHash = 'hash:Password123!';
const authenticateCredentials = (input: unknown, database: never, options?: { emergencyOnly?: boolean }) =>
  authenticate(input, passwordHasher, database, options);

function databaseWith(user: unknown) {
  return { user: { findUnique: vi.fn().mockResolvedValue(user) } } as never;
}

const eligibleUser = () => ({
  id: 'user-1', email: 'pegawai@example.test', password: passwordHash, name: 'Pegawai', image: null,
  isActive: true, deletedAt: null,
  pegawai: {
    id: 'pegawai-1',
    nip: '199001012015031001',
    nipBps: '340058001',
    kipappPegawaiId: '119403',
    namaLengkap: 'Pegawai',
    jabatan: 'Statistisi',
    role: 'PEGAWAI',
    status: 'AKTIF',
    deletedAt: null,
    unitKerja: { id: 'uk-1', code: '6500', name: 'BPS' },
  },
});

describe('authenticateCredentials', () => {
  it('mengembalikan identitas tanpa password beserta nip, nipBps, dan kipappPegawaiId serta menormalisasi email', async () => {
    const database = databaseWith(eligibleUser());
    const result = await authenticateCredentials({ email: ' PEGAWAI@EXAMPLE.TEST ', password: 'Password123!' }, database);
    expect(result?.pegawai.id).toBe('pegawai-1');
    expect(result?.pegawai.nip).toBe('199001012015031001');
    expect(result?.pegawai.nipBps).toBe('340058001');
    expect(result?.pegawai.kipappPegawaiId).toBe('119403');
    expect(result).not.toHaveProperty('password');
    expect(database.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { email: 'pegawai@example.test' } }));
  });

  it.each([
    ['tidak ditemukan', null],
    ['inactive', { ...eligibleUser(), isActive: false }],
    ['deleted', { ...eligibleUser(), deletedAt: new Date() }],
    ['tanpa pegawai', { ...eligibleUser(), pegawai: null }],
    ['pegawai nonaktif', { ...eligibleUser(), pegawai: { ...eligibleUser().pegawai, status: 'TIDAK_AKTIF' } }],
  ])('menolak akun %s secara generik', async (_label, user) => {
    expect(await authenticateCredentials({ email: 'pegawai@example.test', password: 'Password123!' }, databaseWith(user))).toBeNull();
  });

  it('menolak password salah dan input tambahan', async () => {
    expect(await authenticateCredentials({ email: 'pegawai@example.test', password: 'wrong-password' }, databaseWith(eligibleUser()))).toBeNull();
    expect(await authenticateCredentials({ email: 'pegawai@example.test', password: 'Password123!', admin: true }, databaseWith(eligibleUser()))).toBeNull();
  });

  it('mode emergencyOnly menolak pegawai tertaut Menara namun meloloskan akun lokal non-Menara', async () => {
    const verify = vi.fn(passwordHasher.verify);
    const hasher: PasswordHasher = { hash: passwordHasher.hash, verify };
    const menaraLinked = { ...eligibleUser(), pegawai: { ...eligibleUser().pegawai, menaraPegawaiId: 'mnr-1' } };
    const localAdmin = { ...eligibleUser(), pegawai: { ...eligibleUser().pegawai, menaraPegawaiId: null } };

    // Default (termasuk login mobile): pegawai tertaut Menara tetap lolos.
    expect(await authenticate({ email: 'pegawai@example.test', password: 'Password123!' }, hasher, databaseWith(menaraLinked))).not.toBeNull();

    // emergencyOnly: pegawai tertaut Menara ditolak tetapi tetap menjalankan hash verify pembanding.
    verify.mockClear();
    expect(await authenticate({ email: 'pegawai@example.test', password: 'Password123!' }, hasher, databaseWith(menaraLinked), { emergencyOnly: true })).toBeNull();
    expect(verify).toHaveBeenCalledTimes(1);

    // emergencyOnly: akun lokal tanpa menaraPegawaiId tetap boleh masuk.
    expect(await authenticate({ email: 'pegawai@example.test', password: 'Password123!' }, hasher, databaseWith(localAdmin), { emergencyOnly: true })).not.toBeNull();
  });
});
