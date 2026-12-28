/**
 * Modul: Aturan pesan WhatsApp lewat new-reminder (ADR 0014)
 * Tanggung jawab: Teks per peristiwa, batas umur, jeda percobaan, dan kode alasan gagal.
 */

export type WhatsappMessageEvent = 'AKTIVITAS_DIKEMBALIKAN' | 'PENUGASAN_BARU' | 'TENGGAT_BESOK';
export type WhatsappMessageStatus = 'PENDING' | 'ACCEPTED' | 'SENT' | 'FAILED' | 'EXPIRED' | 'SKIPPED';
export type WhatsappResult = Extract<WhatsappMessageStatus, 'SENT' | 'FAILED' | 'EXPIRED'>;

const HOUR_MS = 60 * 60_000;

type EventRule = {
  topic: string;
  /** Generik seperti push: nama aktivitas dan isi pekerjaan tidak keluar dari Kinara. */
  text: string;
  /** Peristiwa ini juga dikirim sebagai push, jadi WhatsApp hanya pengganti. */
  hasPush: boolean;
  /** Pesan yang lebih tua dari ini tidak dikirim lagi. */
  maxAgeMs: number;
};

export const WHATSAPP_EVENTS: Record<WhatsappMessageEvent, EventRule> = {
  AKTIVITAS_DIKEMBALIKAN: {
    topic: 'Review Aktivitas',
    text: 'Ada aktivitas Anda yang dikembalikan untuk direvisi. Silakan buka Kinara untuk melihat catatannya.',
    hasPush: false,
    maxAgeMs: 24 * HOUR_MS,
  },
  PENUGASAN_BARU: {
    topic: 'Penugasan Baru',
    text: 'Anda menerima penugasan baru. Silakan buka Kinara untuk melihatnya.',
    hasPush: true,
    maxAgeMs: 24 * HOUR_MS,
  },
  TENGGAT_BESOK: {
    topic: 'Tenggat Aktivitas',
    text: 'Ada aktivitas Anda yang jatuh tempo besok. Silakan buka Kinara untuk melihatnya.',
    hasPush: true,
    // Dibuat pukul 08 waktu setempat; lewat pukul 20 kata "besok" hampir salah.
    maxAgeMs: 12 * HOUR_MS,
  },
};

/** Jeda berlipat 1, 2, 4, … menit (paling lama satu jam) memberi sekitar dua jam. */
export const WHATSAPP_MAX_ATTEMPTS = 8;

/**
 * Selama ini pesan milik pemilik token perangkat ditahan: push mungkin masih berjalan, atau push
 * tenggat diulang cron 15 menit kemudian. Bila token ternyata mati, pesannya tetap terkirim.
 */
export const WHATSAPP_PUSH_GRACE_MS = 20 * 60_000;

/** Batch besar dibagi new-reminder per jendela 5 menit; lewat dari ini callback dianggap hilang. */
export const WHATSAPP_CALLBACK_TIMEOUT_MS = 4 * HOUR_MS;

/** Teks bebas dari luar bisa memuat nomor telepon, jadi hanya kode yang disimpan. */
export function whatsappReasonCode(error: unknown): string {
  return typeof error === 'string' && /^[a-z][a-z0-9_]{0,59}$/.test(error) ? error : 'unknown_error';
}
