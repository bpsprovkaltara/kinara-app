import { describe, expect, it } from 'bun:test';
import { getMailInboxConfig, isMailInboxEnabled } from '@/shared/config/mail-inbox';
import {
  ConnectKotakMasukSchema,
  KotakMasukAttachmentIndexSchema,
  KotakMasukListQuerySchema,
  KotakMasukUidSchema,
} from '@/shared/validations/kotak-masuk.validation';
import { attachmentDisposition } from '@/interface-adapters/http/content-disposition';
import { TokenCipher } from '@/infrastructure/google/token-cipher';

const KEY = Buffer.alloc(32, 7).toString('base64');

describe('getMailInboxConfig', () => {
  it('mati (fail closed) bila host atau kunci kosong/salah', () => {
    expect(getMailInboxConfig({})).toBeNull();
    expect(getMailInboxConfig({ MAIL_IMAP_HOST: 'mail.bps.go.id' })).toBeNull();
    expect(getMailInboxConfig({ MAIL_CRED_ENC_KEY: KEY })).toBeNull();
    expect(getMailInboxConfig({ MAIL_IMAP_HOST: 'mail.bps.go.id', MAIL_CRED_ENC_KEY: Buffer.alloc(16).toString('base64') })).toBeNull();
    expect(getMailInboxConfig({ MAIL_IMAP_HOST: 'https://mail.bps.go.id', MAIL_CRED_ENC_KEY: KEY })).toBeNull();
    expect(getMailInboxConfig({ MAIL_IMAP_HOST: 'localhost', MAIL_CRED_ENC_KEY: KEY })).toBeNull();
    expect(getMailInboxConfig({ MAIL_IMAP_HOST: 'mail.bps.go.id', MAIL_CRED_ENC_KEY: KEY, MAIL_IMAP_PORT: '99999' })).toBeNull();
    expect(getMailInboxConfig({ MAIL_IMAP_HOST: 'mail.bps.go.id', MAIL_CRED_ENC_KEY: KEY, MAIL_IMAP_PORT: '99a' })).toBeNull();
    expect(isMailInboxEnabled({})).toBe(false);
  });

  it('hidup dengan default port 993; domain dan webmail opsional', () => {
    const config = getMailInboxConfig({ MAIL_IMAP_HOST: ' Mail.BPS.go.id ', MAIL_CRED_ENC_KEY: KEY });
    expect(config).toMatchObject({ host: 'mail.bps.go.id', port: 993, allowedDomain: null, webmailUrl: null });
    expect(config?.encryptionKey.length).toBe(32);
    expect(isMailInboxEnabled({ MAIL_IMAP_HOST: 'mail.bps.go.id', MAIL_CRED_ENC_KEY: KEY })).toBe(true);
  });

  it('membaca port, domain yang diizinkan, dan hanya menerima webmail https', () => {
    expect(
      getMailInboxConfig({
        MAIL_IMAP_HOST: 'mail.bps.go.id',
        MAIL_CRED_ENC_KEY: KEY,
        MAIL_IMAP_PORT: '9993',
        MAIL_ALLOWED_DOMAIN: '@BPS.go.id',
        MAIL_WEBMAIL_URL: 'https://mail.bps.go.id',
      }),
    ).toMatchObject({ port: 9993, allowedDomain: 'bps.go.id', webmailUrl: 'https://mail.bps.go.id/' });
    const insecure = getMailInboxConfig({
      MAIL_IMAP_HOST: 'mail.bps.go.id',
      MAIL_CRED_ENC_KEY: KEY,
      MAIL_ALLOWED_DOMAIN: 'bukan domain',
      MAIL_WEBMAIL_URL: 'http://mail.bps.go.id',
    });
    expect(insecure).toMatchObject({ allowedDomain: null, webmailUrl: null });
    expect(getMailInboxConfig({ MAIL_IMAP_HOST: 'mail.bps.go.id', MAIL_CRED_ENC_KEY: KEY, MAIL_WEBMAIL_URL: '::' })?.webmailUrl).toBeNull();
  });
});

describe('validasi Kotak Masuk', () => {
  it('koneksi: alamat dinormalkan, kata sandi wajib', () => {
    expect(ConnectKotakMasukSchema.parse({ username: ' Nama@BPS.go.id ', password: 'x' })).toEqual({ username: 'nama@bps.go.id', password: 'x' });
    expect(ConnectKotakMasukSchema.safeParse({ username: 'bukan-surel', password: 'x' }).success).toBe(false);
    expect(ConnectKotakMasukSchema.safeParse({ username: 'a@bps.go.id', password: '' }).success).toBe(false);
  });

  it('daftar: default halaman, flag belum dibaca, dan pencarian kosong diabaikan', () => {
    expect(KotakMasukListQuerySchema.parse({})).toEqual({ page: 1, limit: 25, unread: false, q: undefined });
    expect(KotakMasukListQuerySchema.parse({ page: '2', limit: '10', unread: '1', q: '  rapat ' })).toEqual({ page: 2, limit: 10, unread: true, q: 'rapat' });
    expect(KotakMasukListQuerySchema.parse({ unread: 'false', q: '   ' })).toMatchObject({ unread: false, q: undefined });
    expect(KotakMasukListQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
    expect(KotakMasukListQuerySchema.safeParse({ unread: 'ya' }).success).toBe(false);
  });

  it('UID dan indeks lampiran harus bilangan bulat dalam batas', () => {
    expect(KotakMasukUidSchema.parse('42')).toBe(42);
    for (const bad of ['0', '-1', '1.5', 'abc', '4294967296']) expect(KotakMasukUidSchema.safeParse(bad).success).toBe(false);
    expect(KotakMasukAttachmentIndexSchema.parse('0')).toBe(0);
    expect(KotakMasukAttachmentIndexSchema.safeParse('-1').success).toBe(false);
  });
});

describe('attachmentDisposition', () => {
  it('selalu unduhan dengan nama ASCII aman dan nama UTF-8', () => {
    expect(attachmentDisposition('Undangan rapat.pdf')).toBe(`attachment; filename="Undangan rapat.pdf"; filename*=UTF-8''Undangan%20rapat.pdf`);
    const header = attachmentDisposition('Laporan "akhir" é.pdf');
    expect(header).toContain('filename="Laporan _akhir_ _.pdf"');
    expect(header).toContain(`filename*=UTF-8''Laporan%20%22akhir%22%20%C3%A9.pdf`);
  });
});

describe('TokenCipher untuk kata sandi surel', () => {
  it('ciphertext kata sandi tidak bisa dibaca dengan keperluan lain', () => {
    const cipher = new TokenCipher(Buffer.alloc(32, 3));
    const encrypted = cipher.encrypt('rahasia', 'mail-inbox-password');
    expect(encrypted).not.toContain('rahasia');
    expect(cipher.decrypt(encrypted, 'mail-inbox-password')).toBe('rahasia');
    expect(cipher.decrypt(encrypted, 'gdrive-refresh-token')).toBeNull();
  });
});
