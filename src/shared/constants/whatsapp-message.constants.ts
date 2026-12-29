/**
 * Modul: Konstanta: whatsapp-message.constants.ts
 * Tanggung jawab: Label tampilan untuk peristiwa dan alasan gagal WhatsApp.
 */

export const WHATSAPP_EVENT_LABELS: Record<string, string> = {
  AKTIVITAS_DIKEMBALIKAN: 'Aktivitas dikembalikan',
  PENUGASAN_BARU: 'Penugasan baru',
  TENGGAT_BESOK: 'Tenggat besok',
};

const REASON_LABELS: Record<string, string> = {
  missing_menara_id: 'Pegawai belum terhubung ke Menara',
  recipient_missing_phone: 'Pegawai belum punya nomor WhatsApp yang sah di Menara',
  unknown_user: 'Pegawai belum dikenal new-reminder',
  invalid_phone: 'Nomor WhatsApp pegawai tidak sah',
  reachout_restricted: 'WhatsApp menolak pesan karena pegawai belum pernah menghubungi bot',
  sla_expired: 'Pesan melewati batas waktu kirim',
  invalid_api_key: 'Kunci API new-reminder ditolak',
  forbidden: 'Kunci API new-reminder tidak punya izin kirim',
  gateway_unreachable: 'new-reminder tidak terjangkau',
  unknown_response: 'Jawaban new-reminder tidak dikenali',
  unknown_error: 'WhatsApp gagal mengirim pesan',
};

/** Penjelasan kegagalan yang bisa ditindaklanjuti Super Admin. */
export function whatsappReasonLabel(status: string, reason: string | null): string {
  if (status === 'ACCEPTED') return 'Belum ada kabar hasil dari new-reminder';
  if (reason) return REASON_LABELS[reason] ?? `Galat lain (${reason})`;
  return status === 'EXPIRED' ? REASON_LABELS.sla_expired : 'Alasan tidak diketahui';
}
