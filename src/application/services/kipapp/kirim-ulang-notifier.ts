/**
 * Modul: Notifikasi Pelaksanaan perlu dikirim ulang (spec #223).
 * Tanggung jawab: Memberi tahu pengirim saat isi aktivitas berubah karena tindakan orang lain,
 * misalnya ketua menolak bukti yang sudah terkirim. Kegagalan kanal tidak membatalkan tindakan itu.
 */

import type { INotificationPort } from '@/core/ports/INotificationPort';
import type { IPushNotificationSender } from '@/core/ports/IPushNotificationSender';
import type { KipappKirimService } from './kipapp-kirim-service';

const TITLE = 'Pelaksanaan perlu dikirim ulang';
const MESSAGE = 'Bukti dukung yang sudah dikirim ke KIPAPP ditolak ketua. Perbarui buktinya, lalu kirim ulang.';

export function createKirimUlangNotifier({
  kirim,
  inApp,
  push,
  logError = (message, error) => console.error(message, error),
}: {
  kirim: Pick<KipappKirimService, 'findPegawaiPerluKirimUlang'>;
  inApp: Pick<INotificationPort, 'notifyPegawaiById'>;
  push: IPushNotificationSender;
  logError?: (message: string, error: unknown) => void;
}) {
  return async (aktivitasId: string): Promise<void> => {
    try {
      const pegawaiIds = await kirim.findPegawaiPerluKirimUlang(aktivitasId);
      if (pegawaiIds.length === 0) return;
      const results = await Promise.allSettled([
        ...pegawaiIds.map((id) => inApp.notifyPegawaiById(id, { title: TITLE, message: MESSAGE, link: '/task' })),
        push.sendToPegawaiIds({
          pegawaiIds,
          notification: { title: TITLE, body: MESSAGE },
          data: { type: 'kipapp.kirim_ulang', aktivitasId },
        }),
      ]);
      for (const result of results) {
        if (result.status === 'rejected') logError('KirimUlangNotifier error:', result.reason);
      }
    } catch (error) {
      logError('KirimUlangNotifier error:', error);
    }
  };
}
