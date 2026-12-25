/**
 * Modul: feature switch Kotak Masuk (IMAP hanya baca, server saja).
 *
 * Fitur hidup hanya bila host IMAP dan kunci enkripsi terisi dan valid; nilai
 * kosong atau salah membuat fitur mati (fail closed). Host IMAP sengaja tetap di
 * konfigurasi server agar pegawai tidak bisa mengarahkan Kinara ke server lain.
 */

export interface MailInboxConfig {
  host: string;
  /** Port IMAP dengan TLS langsung (implicit TLS), biasanya 993. */
  port: number;
  /** Kunci AES-256-GCM 32 byte untuk kata sandi kotak surat. */
  encryptionKey: Buffer;
  /** Domain alamat yang boleh dihubungkan, mis. `bps.go.id`; `null` = semua. */
  allowedDomain: string | null;
  /** Webmail untuk membalas surel, mis. https://mail.bps.go.id; `null` = tidak ditampilkan. */
  webmailUrl: string | null;
}

type Env = Record<string, string | undefined>;

const HOST_PATTERN = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

function decodeKey(raw: string | undefined): Buffer | null {
  const value = raw?.trim();
  if (!value) return null;
  const key = Buffer.from(value, 'base64');
  return key.length === 32 ? key : null;
}

function parsePort(raw: string | undefined): number | null {
  const value = raw?.trim();
  if (!value) return 993;
  if (!/^\d+$/.test(value)) return null;
  const port = Number(value);
  return port >= 1 && port <= 65535 ? port : null;
}

function parseWebmailUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function parseDomain(raw: string | undefined): string | null {
  const value = raw?.trim().toLowerCase().replace(/^@/, '');
  return value && HOST_PATTERN.test(value) ? value : null;
}

/** Konfigurasi Kotak Masuk atau `null` bila fitur mati. */
export function getMailInboxConfig(env: Env = process.env): MailInboxConfig | null {
  const host = env.MAIL_IMAP_HOST?.trim().toLowerCase();
  const port = parsePort(env.MAIL_IMAP_PORT);
  const encryptionKey = decodeKey(env.MAIL_CRED_ENC_KEY);
  if (!host || !HOST_PATTERN.test(host) || !port || !encryptionKey) return null;
  return {
    host,
    port,
    encryptionKey,
    allowedDomain: parseDomain(env.MAIL_ALLOWED_DOMAIN),
    webmailUrl: parseWebmailUrl(env.MAIL_WEBMAIL_URL),
  };
}

/** `true` hanya bila konfigurasi Kotak Masuk valid. */
export function isMailInboxEnabled(env: Env = process.env): boolean {
  return getMailInboxConfig(env) !== null;
}
