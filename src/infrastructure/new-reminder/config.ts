/**
 * Modul: Konfigurasi new-reminder
 * Tanggung jawab: Membaca environment. Ketiga nilai wajib ada; bila satu kosong, fitur mati
 *   dengan tenang: tidak ada pesan yang dicatat maupun panggilan keluar.
 */

export type NewReminderConfig = { baseUrl: string; apiKey: string; webhookSecret: string };

/** `null` berarti fitur WhatsApp mati. */
export function readNewReminderConfig(): NewReminderConfig | null {
  const baseUrl = process.env.NEW_REMINDER_BASE_URL?.trim();
  const apiKey = process.env.NEW_REMINDER_API_KEY?.trim();
  // Tanpa secret, hasil kirim tidak pernah diketahui.
  const webhookSecret = process.env.NEW_REMINDER_WEBHOOK_SECRET?.trim();
  return baseUrl && apiKey && webhookSecret && isSafeUrl(baseUrl) ? { baseUrl, apiKey, webhookSecret } : null;
}

/** Kunci API tidak boleh lewat HTTP biasa di production. */
function isSafeUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol } = new URL(value);
  return protocol === 'https:' || (protocol === 'http:' && process.env.NODE_ENV !== 'production');
}
