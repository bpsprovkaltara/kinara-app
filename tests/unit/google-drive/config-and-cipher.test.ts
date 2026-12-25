import { describe, expect, it } from 'bun:test';
import { getGoogleDriveConfig, isGoogleDriveEnabled } from '@/shared/config/google-drive';
import { TokenCipher } from '@/infrastructure/google/token-cipher';

const KEY = Buffer.alloc(32, 7).toString('base64');
const FULL = {
  GOOGLE_DRIVE_CLIENT_ID: 'client-id',
  GOOGLE_DRIVE_CLIENT_SECRET: 'client-secret',
  GOOGLE_TOKEN_ENC_KEY: KEY,
  AUTH_URL: 'https://kinara.example.go.id/',
};

describe('Google Drive feature switch', () => {
  it('mati bila salah satu variabel kosong', () => {
    expect(isGoogleDriveEnabled({})).toBe(false);
    for (const key of Object.keys(FULL)) {
      expect(isGoogleDriveEnabled({ ...FULL, [key]: '' }), key).toBe(false);
    }
  });

  it('mati bila kunci enkripsi bukan 32 byte atau redirect bukan https', () => {
    expect(isGoogleDriveEnabled({ ...FULL, GOOGLE_TOKEN_ENC_KEY: Buffer.alloc(16).toString('base64') })).toBe(false);
    expect(isGoogleDriveEnabled({ ...FULL, AUTH_URL: 'http://kinara.example.go.id' })).toBe(false);
    expect(isGoogleDriveEnabled({ ...FULL, AUTH_URL: 'bukan url' })).toBe(false);
  });

  it('hidup dengan redirect turunan AUTH_URL, NEXTAUTH_URL, atau URI eksplisit', () => {
    expect(getGoogleDriveConfig(FULL)?.redirectUri).toBe('https://kinara.example.go.id/api/v1/google-drive/callback');
    expect(getGoogleDriveConfig({ ...FULL, AUTH_URL: undefined, NEXTAUTH_URL: 'http://localhost:3000' })?.redirectUri)
      .toBe('http://localhost:3000/api/v1/google-drive/callback');
    expect(getGoogleDriveConfig({ ...FULL, GOOGLE_DRIVE_REDIRECT_URI: 'https://lain.example/cb' })?.redirectUri)
      .toBe('https://lain.example/cb');
    expect(getGoogleDriveConfig(FULL)?.encryptionKey.length).toBe(32);
  });
});

describe('TokenCipher', () => {
  const cipher = new TokenCipher(Buffer.alloc(32, 1));

  it('mengenkripsi dan membuka kembali untuk keperluan yang sama', () => {
    const sealed = cipher.encrypt('refresh-token-rahasia', 'gdrive-refresh-token');
    expect(sealed).not.toContain('refresh-token-rahasia');
    expect(sealed.startsWith('v1.')).toBe(true);
    expect(cipher.decrypt(sealed, 'gdrive-refresh-token')).toBe('refresh-token-rahasia');
  });

  it('menolak keperluan lain, kunci lain, nilai rusak, dan versi asing', () => {
    const sealed = cipher.encrypt('x', 'gdrive-refresh-token');
    expect(cipher.decrypt(sealed, 'gdrive-oauth-state')).toBeNull();
    expect(new TokenCipher(Buffer.alloc(32, 2)).decrypt(sealed, 'gdrive-refresh-token')).toBeNull();
    const parts = sealed.split('.');
    expect(cipher.decrypt([parts[0], parts[1], parts[2], 'AAAA'].join('.'), 'gdrive-refresh-token')).toBeNull();
    expect(cipher.decrypt(sealed.replace('v1.', 'v2.'), 'gdrive-refresh-token')).toBeNull();
    expect(cipher.decrypt('v1.pendek.x.y', 'gdrive-refresh-token')).toBeNull();
    expect(cipher.decrypt('acak', 'gdrive-refresh-token')).toBeNull();
  });

  it('menolak kunci yang bukan 32 byte', () => {
    expect(() => new TokenCipher(Buffer.alloc(8))).toThrow('32 byte');
  });
});
