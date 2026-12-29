/**
 * Modul: Pencatatan pesan WhatsApp
 * Tanggung jawab: Menambah baris antrean di dalam transaksi peristiwanya, tanpa panggilan HTTP.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import type { WhatsappMessageEvent } from '@/core/services/whatsapp-message';
import { readNewReminderConfig } from '@/infrastructure/new-reminder/config';

/** Satu pesan per pegawai, meski peristiwanya memuat banyak aktivitas untuk orang yang sama. */
export async function recordWhatsappMessages(
  tx: Prisma.TransactionClient,
  event: WhatsappMessageEvent,
  pegawaiIds: string[],
): Promise<void> {
  if (pegawaiIds.length === 0 || !readNewReminderConfig()) return;
  // Keanggotaan RK bisa masih ada setelah pegawainya nonaktif atau dihapus.
  const active = await tx.pegawai.findMany({
    where: { id: { in: pegawaiIds }, status: 'AKTIF', deletedAt: null },
    select: { id: true },
  });
  await tx.whatsappMessage.createMany({ data: active.map(({ id }) => ({ pegawaiId: id, event })) });
}
