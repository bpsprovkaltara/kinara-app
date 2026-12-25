/**
 * Modul: Enkripsi token Google dan kata sandi Kotak Masuk (AES-256-GCM).
 * Tanggung jawab: Enkripsi refresh token dan cookie state OAuth. `purpose` dipakai sebagai
 *   AAD sehingga ciphertext untuk satu keperluan tidak bisa dipakai ulang untuk keperluan lain.
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const VERSION = 'v1';

export type TokenPurpose = 'gdrive-refresh-token' | 'gdrive-oauth-state' | 'mail-inbox-password';

export class TokenCipher {
  constructor(private readonly key: Buffer) {
    if (key.length !== 32) throw new Error('Kunci enkripsi harus 32 byte');
  }

  encrypt(plaintext: string, purpose: TokenPurpose): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(Buffer.from(purpose));
    const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [VERSION, iv.toString('base64url'), tag.toString('base64url'), body.toString('base64url')].join('.');
  }

  /** `null` untuk nilai rusak, kunci lain, atau keperluan lain (fail closed). */
  decrypt(value: string, purpose: TokenPurpose): string | null {
    const parts = value.split('.');
    if (parts.length !== 4 || parts[0] !== VERSION) return null;
    try {
      const [, iv, tag, body] = parts.map((p, i) => (i === 0 ? Buffer.alloc(0) : Buffer.from(p, 'base64url')));
      if (iv.length !== 12 || tag.length !== 16) return null;
      const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
      decipher.setAAD(Buffer.from(purpose));
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
    } catch {
      return null;
    }
  }
}
