import { describe, expect, it } from 'bun:test';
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

describe('mobile JWT — validasi struktur dan claim', () => {
  const now = new Date('2026-07-19T00:00:00Z');
  const iat = Math.floor(now.getTime() / 1000);
  const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '');
  const json = (value: unknown) => b64(new TextEncoder().encode(JSON.stringify(value)));
  const forge = async (payload: Record<string, unknown>, header: Record<string, unknown> = { alg: 'HS256', typ: 'JWT' }) => {
    const input = `${json(header)}.${json(payload)}`;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return `${input}.${b64(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(input))))}`;
  };
  const valid = {
    id: 'user-1', sub: 'user-1', email: 'pegawai@example.test', name: 'Pegawai', iss: 'kinara', aud: 'kinara-mobile',
    jti: '11111111-1111-4111-8111-111111111111', iat, exp: iat + 3600,
    pegawai: { id: 'pegawai-1', nip: '1', namaLengkap: 'Pegawai', jabatan: 'Statistisi', role: 'PEGAWAI' },
  };
  const verify = (token: string) => verifyMobileToken(token, { secret, now });

  it('token hasil forge yang valid diterima (kontrol)', async () => {
    await expect(verify(await forge(valid))).resolves.toMatchObject({ sub: 'user-1' });
  });

  it('secret kosong atau < 32 byte dilempar apa adanya, tidak disamarkan', async () => {
    const previous = process.env.AUTH_SECRET;
    delete process.env.AUTH_SECRET;
    try {
      await expect(signMobileToken(valid)).rejects.toThrow('AUTH_SECRET belum dikonfigurasi');
      await expect(verifyMobileToken(await forge(valid), { now })).rejects.toThrow('AUTH_SECRET belum dikonfigurasi');
    } finally {
      if (previous === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = previous;
    }
    await expect(verifyMobileToken(await forge(valid), { secret: 'pendek', now })).rejects.toThrow('AUTH_SECRET minimal 32 byte');
  });

  it.each([
    ['terlalu panjang', 'a'.repeat(8_193)],
    ['segmen kurang', 'a.b'],
    ['segmen lebih', 'a.b.c.d'],
  ])('menolak token %s', async (_label, token) => {
    await expect(verify(token)).rejects.toThrow('Token Bearer tidak valid');
  });

  it('menolak header selain HS256/JWT dan signature dengan panjang berbeda', async () => {
    await expect(verify(await forge(valid, { alg: 'none', typ: 'JWT' }))).rejects.toThrow('Token Bearer tidak valid');
    await expect(verify(await forge(valid, { alg: 'HS256', typ: 'JWS' }))).rejects.toThrow('Token Bearer tidak valid');
    const [h, p] = (await forge(valid)).split('.');
    await expect(verify(`${h}.${p}.AAAA`)).rejects.toThrow('Token Bearer tidak valid');
  });

  it.each([
    ['iss salah', { iss: 'lain' }],
    ['exp bukan integer', { exp: 1.5 }],
    ['iat bukan integer', { iat: 'x' }],
    ['iat di masa depan', { iat: iat + 120, exp: iat + 3600 }],
    ['exp <= iat', { iat: iat - 10, exp: iat - 10 }],
    ['ttl > 30 hari', { iat: iat - 10, exp: iat + 31 * 86_400 }],
    ['sub berbeda dari id', { sub: 'user-2' }],
    ['email bukan string', { email: 1 }],
    ['jti bukan UUID', { jti: 'bukan-uuid' }],
    ['email kosong', { email: '' }],
    ['pegawai hilang', { pegawai: undefined }],
    ['role pegawai hilang', { pegawai: { ...valid.pegawai, role: undefined } }],
  ])('menolak claim: %s', async (_label, patch) => {
    await expect(verify(await forge({ ...valid, ...patch }))).rejects.toThrow('Token Bearer tidak valid');
  });
});
