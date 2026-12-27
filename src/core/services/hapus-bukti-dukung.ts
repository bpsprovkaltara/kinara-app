/**
 * Modul: Aturan hapus bukti dukung
 * Tanggung jawab: Satu sumber aturan siapa yang boleh menghapus bukti dan kapan; dipakai
 *   saat menghapus dan saat menandai `canDelete` pada daftar bukti.
 */

import type { AktivitasLampiran } from '@/core/entities/AktivitasLampiran';
import { AuthorizationError, ConflictError, type DomainError } from '@/core/errors/domain-error';

/** Bukti tidak berubah selama ditinjau ketua atau sesudah aktivitas selesai. */
export const STATUS_AKTIVITAS_BUKTI_TERKUNCI = ['REVIEW', 'REVIEWED', 'DONE'] as const;

export interface PelakuHapusBukti {
  pegawaiId: string;
  /** Anggota RK aktif, atau pemilik aktivitas yang belum tertaut; bukan ketua atau admin. */
  isAnggota: boolean;
}

/** Alasan bukti tidak boleh dihapus, atau `null` bila boleh. */
export function alasanTolakHapusBukti(
  lampiran: AktivitasLampiran,
  statusAktivitas: string,
  pelaku: PelakuHapusBukti,
): DomainError | null {
  if ((STATUS_AKTIVITAS_BUKTI_TERKUNCI as readonly string[]).includes(statusAktivitas)) {
    return new ConflictError('Bukti dukung tidak bisa dihapus saat aktivitas direview atau sudah selesai');
  }
  if (lampiran.status === 'APPROVED') {
    return new ConflictError('Bukti dukung yang sudah disetujui tidak bisa dihapus');
  }
  const isPengunggah = lampiran.uploadedById === pelaku.pegawaiId;
  if (isPengunggah || (lampiran.status === 'REJECTED' && pelaku.isAnggota)) return null;
  return new AuthorizationError(
    lampiran.status === 'REJECTED'
      ? 'Bukti yang ditolak hanya bisa dihapus pengunggah atau anggota RK ini'
      : 'Bukti yang masih menunggu hanya bisa dihapus pengunggahnya',
  );
}
