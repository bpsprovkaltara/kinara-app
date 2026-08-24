import { describe, expect, it } from 'vitest';
import { signMobileToken, verifyMobileToken } from '@/infrastructure/auth/mobile-jwt';

const secret = 'test-secret-with-at-least-thirty-two-bytes';

describe('mobile JWT', () => {
  const identity = {
    id: 'user-1',
    email: 'pegawai@example.test',
    name: 'Pegawai',
    pegawai: { id: 'pegawai-1', nip: '1', namaLengkap: 'Pegawai', jabatan: 'Statistisi', role: 'PEGAWAI' },
  };

  it('menandatangani claim mobile yang diwajibkan', async () => {
    const result = await signMobileToken(identity, { secret, now: new Date('2026-07-19T00:00:00Z') });
    const payload = await verifyMobileToken(result.token, { secret, now: new Date('2026-07-20T00:00:00Z') });

    expect(payload.sub).toBe('user-1');
    expect(payload.iss).toBe('kinara');
    expect(payload.aud).toBe('kinara-mobile');
    expect(payload.pegawai.id).toBe('pegawai-1');
    expect(result.expiresAt).toBe('2026-08-18T00:00:00.000Z');
  });

  it.each([
    ['issuer', { issuer: 'other' }],
    ['audience', { audience: 'other' }],
  ])('menolak %s yang salah', async (_label, override) => {
    const signed = await signMobileToken(identity, { secret, ...override });
    await expect(verifyMobileToken(signed.token, { secret })).rejects.toThrow('Token Bearer tidak valid');
  });

  it('menolak token kedaluwarsa dan token yang diubah', async () => {
    const signed = await signMobileToken(identity, { secret, now: new Date('2026-01-01T00:00:00Z'), expiresInSeconds: 1 });
    await expect(verifyMobileToken(signed.token, { secret, now: new Date('2026-01-02T00:00:00Z') })).rejects.toThrow();
    await expect(verifyMobileToken(`${signed.token.slice(0, -1)}x`, { secret })).rejects.toThrow();
  });
});
