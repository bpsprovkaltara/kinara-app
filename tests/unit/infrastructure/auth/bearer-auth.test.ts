import { describe, expect, it, vi } from 'vitest';
import { resolveAuthSession } from '@/infrastructure/auth/bearer-auth';
import { signMobileToken } from '@/infrastructure/auth/mobile-jwt';
import { AppError } from '@/application/errors/AppError';

const secret = 'test-secret-with-at-least-thirty-two-bytes';
const identity = {
  id: 'user-1', email: 'pegawai@example.test', name: 'Pegawai',
  pegawai: { id: 'pegawai-1', nip: '1', namaLengkap: 'Pegawai', jabatan: 'Statistisi', role: 'PEGAWAI' },
};

describe('Bearer precedence', () => {
  it('memakai Bearer ketika tersedia dan tidak membaca cookie', async () => {
    const { token } = await signMobileToken(identity, { secret });
    const cookieAuth = vi.fn();
    const session = await resolveAuthSession(`Bearer ${token}`, cookieAuth, secret);
    expect(session?.user.id).toBe('user-1');
    expect(cookieAuth).not.toHaveBeenCalled();
  });

  it('tidak fallback ke cookie bila Bearer invalid', async () => {
    const cookieAuth = vi.fn().mockResolvedValue({ user: { id: 'cookie-user' } });
    await expect(resolveAuthSession('Bearer invalid', cookieAuth, secret)).rejects.toSatisfy((error) => {
      return error instanceof AppError && error.code === 'AUTHENTICATION_ERROR';
    });
    expect(cookieAuth).not.toHaveBeenCalled();
  });

  it('mendelegasikan ke cookie bila Authorization tidak ada', async () => {
    const cookieSession = { user: { id: 'cookie-user' } };
    expect(await resolveAuthSession(null, async () => cookieSession, secret)).toBe(cookieSession);
  });
});
