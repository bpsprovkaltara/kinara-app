import { beforeAll, describe, expect, it, vi } from 'vitest';
import { authenticateCredentials } from '@/core/use-cases/auth/AuthenticateCredentials';
import { hashPassword } from '@/shared/utils/password';

let passwordHash: string;
beforeAll(async () => { passwordHash = await hashPassword('Password123!'); });

function databaseWith(user: unknown) {
  return { user: { findUnique: vi.fn().mockResolvedValue(user) } } as never;
}

const eligibleUser = () => ({
  id: 'user-1', email: 'pegawai@example.test', password: passwordHash, name: 'Pegawai', image: null,
  isActive: true, deletedAt: null,
  pegawai: { id: 'pegawai-1', nip: '1', namaLengkap: 'Pegawai', jabatan: 'Statistisi', role: 'PEGAWAI', status: 'AKTIF', deletedAt: null, unitKerja: { id: 'uk-1', code: '6500', name: 'BPS' } },
});

describe('authenticateCredentials', () => {
  it('mengembalikan identitas tanpa password dan menormalisasi email', async () => {
    const database = databaseWith(eligibleUser());
    const result = await authenticateCredentials({ email: ' PEGAWAI@EXAMPLE.TEST ', password: 'Password123!' }, database);
    expect(result?.pegawai.id).toBe('pegawai-1');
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

  it('menolak password salah', async () => {
    expect(await authenticateCredentials({ email: 'pegawai@example.test', password: 'wrong-password' }, databaseWith(eligibleUser()))).toBeNull();
  });

  it('mengabaikan field ekstra body (kompatibel NextAuth Credentials callback)', async () => {
    const database = databaseWith(eligibleUser());
    const result = await authenticateCredentials(
      {
        email: 'pegawai@example.test',
        password: 'Password123!',
        csrfToken: 'x',
        callbackUrl: '/dashboard',
        json: true,
      },
      database,
    );
    expect(result?.pegawai.id).toBe('pegawai-1');
  });
});
