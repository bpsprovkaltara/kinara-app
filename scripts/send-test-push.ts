/**
 * CLI lokal untuk smoke test FCM ke satu pegawai.
 * Wajib diaktifkan eksplisit lewat environment agar tidak terkirim tanpa sengaja.
 */

import { z } from 'zod';
import { prisma } from '../src/infrastructure/database/prisma/client';
import { FirebasePushNotificationSender } from '../src/infrastructure/notifications/FirebasePushNotificationSender';

const environmentSchema = z.object({
  PUSH_TEST_ENABLED: z.literal('true'),
  PUSH_TEST_PEGAWAI_ID: z.string().uuid(),
});

async function main(): Promise<void> {
  const environment = environmentSchema.safeParse(process.env);
  if (!environment.success) {
    throw new Error('Push test tidak diaktifkan atau target tidak valid');
  }

  const sender = new FirebasePushNotificationSender(prisma);
  const summary = await sender.sendToPegawaiIds({
    pegawaiIds: [environment.data.PUSH_TEST_PEGAWAI_ID],
    notification: {
      title: 'Uji notifikasi Kinara',
      body: 'Notifikasi uji dari environment backend.',
    },
    data: { type: 'kinara.test' },
  });

  // Hanya agregat; device token dan identitas pegawai tidak pernah dicetak.
  console.info(JSON.stringify(summary));
}

main()
  .catch(() => {
    console.error('Push test gagal');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
