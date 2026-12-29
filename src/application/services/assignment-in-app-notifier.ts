/**
 * Modul: Notifikasi in-app untuk penugasan baru
 * Tanggung jawab: Mencatat penugasan baru (delegasi aktivitas atau penambahan ke
 * RK Anggota) di daftar notifikasi pegawai, agar terlihat di lonceng web dan
 * layar Notifikasi PWA mobile meski push tidak terkirim.
 */

import type { INotificationPort, NotificationPayload } from '@/core/ports/INotificationPort';
import type { NewAssignmentMetadata } from '@/core/use-cases/aktivitas/BulkCreateAktivitas';

export type InAppNotificationSummary = {
  targeted: number;
  created: number;
  failed: number;
};

/** Teks notifikasi; generik seperti push agar aman tampil di daftar mana pun. */
export function assignmentNotificationPayload(assignment: NewAssignmentMetadata): NotificationPayload {
  if (assignment.aktivitasId) {
    return {
      title: 'Penugasan baru',
      message: 'Ketua tim mendelegasikan aktivitas baru kepada Anda. Buka Tugas saya untuk melihatnya.',
      link: '/task',
    };
  }
  return {
    title: 'Penugasan baru',
    message: 'Anda ditambahkan ke RK Anggota baru.',
    link: '/rk-anggota',
  };
}

/** Hanya memakai metadata dari operasi create/add yang sudah ter-commit. */
export class AssignmentInAppNotifier {
  constructor(
    private readonly notifications: INotificationPort,
    private readonly logError: (message: string, error: unknown) => void = (message, error) =>
      console.error(message, error),
  ) {}

  async notify(assignments: NewAssignmentMetadata[]): Promise<InAppNotificationSummary> {
    const summary: InAppNotificationSummary = { targeted: 0, created: 0, failed: 0 };
    for (const assignment of assignments) {
      const payload = assignmentNotificationPayload(assignment);
      for (const pegawaiId of new Set(assignment.pegawaiIds)) {
        summary.targeted += 1;
        try {
          await this.notifications.notifyPegawaiById(pegawaiId, payload);
          summary.created += 1;
        } catch (error) {
          // Best-effort: satu penerima gagal tidak menghentikan penerima lain.
          summary.failed += 1;
          this.logError('AssignmentInAppNotifier error:', error);
        }
      }
    }
    return summary;
  }
}
