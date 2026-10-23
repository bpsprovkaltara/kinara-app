/**
 * Modul: Use case: AutoAssessSiklusAktivitas
 * Tanggung jawab: Fallback penilaian otomatis saat siklus ditutup.
 *   Semua aktivitas non-DONE dalam siklus dinilai berdasarkan matriks:
 *
 *   Status       | Kondisi dueDate          | Skor otomatis
 *   -------------|--------------------------|---------------
 *   REVIEWED     | (any)                    | NILAI_95_100 — ketua sudah lihat, lupa nilai
 *   REVIEW       | submit tepat waktu       | NILAI_90_95  — submit ≤ dueDate
 *   REVIEW       | submit terlambat / null  | NILAI_85_90  — submit > dueDate atau tak diketahui
 *   REVISI       | (any)                    | NILAI_75_80  — lampiran ditolak, belum direvisi
 *   IN_PROGRESS  | (any)                    | NILAI_75_80  — masih dikerjakan saat siklus tutup
 *   TODO         | dueDate sudah lewat      | NILAI_70_75  — tidak dimulai + overdue
 *   TODO         | dueDate belum / null     | NILAI_75_80  — tidak dimulai
 *   BLOCKED      | (any)                    | NILAI_75_80  — terblokir
 *
 *   Aktivitas yang sudah DONE di-skip.
 *   Aktivitas tanpa RK aktif (belum tertaut / RK diarsipkan) di-skip.
 *   dinilaiById = null menandakan penilaian sistem (bukan manusia).
 */

import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';

/** Use case: AutoAssessSiklusAktivitasUseCase. */
export class AutoAssessSiklusAktivitasUseCase {
  constructor(private aktivitasRepo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(siklusId: string, closedAt: Date) {
    const targets = await this.aktivitasRepo.findNonDoneInSiklus(siklusId);
    let assessed = 0;

    for (const a of targets) {
      // Guard defensif: skip jika ternyata sudah DONE
      if (a.status === 'DONE') continue;
      // Aktivitas tanpa RK aktif tidak dinilai otomatis (M2 §4.3); RK diarsipkan menunggu penautan ulang (M3).
      if (a.statusTautan !== 'TERTAUT') continue;

      const rentangNilai = computeAutoScore(
        a.status,
        a.dueDate ?? null,
        a.submittedForReviewAt ?? null,
        closedAt,
      );

      await this.aktivitasRepo.update(a.id, {
        status: 'DONE',
        completedAt: closedAt,
        rentangNilai,
        dinilaiById: null,    // null = penilaian sistem
        dinilaiAt: closedAt,
        autoAssessedAt: closedAt,
      });
      assessed++;
    }

    return { assessed, total: targets.length };
  }
}

/**
 * Hitung skor otomatis berdasarkan status aktivitas dan ketepatan waktu submit.
 * Fungsi ini adalah inti dari matriks scoring — perubahan aturan bisnis hanya di sini.
 */
export function computeAutoScore(
  status: string,
  dueDate: Date | null,
  submittedForReviewAt: Date | null,
  now: Date,
): string {
  // Kondisi A1: Ketua sudah mark reviewed (buka & lihat), tapi lupa beri skor
  if (status === 'REVIEWED') return 'NILAI_95_100';

  // Kondisi A2/A3/A4: Anggota sudah submit, ketua tidak sempat membuka sama sekali
  if (status === 'REVIEW') {
    if (submittedForReviewAt && dueDate && submittedForReviewAt <= dueDate) {
      return 'NILAI_90_95'; // submit tepat waktu atau sebelum dueDate
    }
    return 'NILAI_85_90'; // submit terlambat, atau waktu submit tidak tercatat
  }

  // Kondisi A7: Belum dimulai sama sekali dan sudah melewati deadline
  if (status === 'TODO' && dueDate !== null && dueDate < now) {
    return 'NILAI_70_75';
  }

  // Kondisi A5, A6, A8, A9: REVISI, IN_PROGRESS, TODO (tanpa/belum lewat deadline), BLOCKED
  return 'NILAI_75_80';
}
