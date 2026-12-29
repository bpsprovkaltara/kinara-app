/**
 * Modul: Composition: whatsapp-message.ts
 * Tanggung jawab: Wiring antrean WhatsApp dengan klien new-reminder dari environment.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaWhatsappMessageStore } from '@/infrastructure/database/repositories/PrismaWhatsappMessageStore';
import { readNewReminderConfig } from '@/infrastructure/new-reminder/config';
import { NewReminderHttpClient } from '@/infrastructure/new-reminder/NewReminderHttpClient';
import { SendWhatsappMessagesUseCase } from '@/core/use-cases/whatsapp-message/SendWhatsappMessages';
import { RecordWhatsappResultUseCase } from '@/core/use-cases/whatsapp-message/RecordWhatsappResult';
import { ListFailedWhatsappMessagesUseCase } from '@/core/use-cases/whatsapp-message/ListFailedWhatsappMessages';

const store = () => new PrismaWhatsappMessageStore(prisma);

export function resolveSendWhatsappMessagesUseCase() {
  const config = readNewReminderConfig();
  return new SendWhatsappMessagesUseCase(
    config ? new NewReminderHttpClient(config) : null,
    store(),
    Boolean(process.env.FIREBASE_SERVICE_ACCOUNT),
  );
}

export function resolveRecordWhatsappResultUseCase() {
  return new RecordWhatsappResultUseCase(store());
}

export function resolveListFailedWhatsappMessagesUseCase() {
  return new ListFailedWhatsappMessagesUseCase(store());
}

/** Untuk halaman pantau: daftar kosong berbeda arti bila fiturnya memang mati. */
export function isWhatsappConfigured(): boolean {
  return readNewReminderConfig() !== null;
}

/** Untuk `after()`: kirim segera setelah respons. Tidak pernah melempar; yang gagal diambil lagi oleh cron. */
export async function sendWhatsappMessages(): Promise<void> {
  try {
    await resolveSendWhatsappMessagesUseCase().execute();
  } catch (error) {
    console.error('[whatsapp] putaran kirim gagal:', error instanceof Error ? error.name : 'galat');
  }
}
