/**
 * Modul: Use case: ListFailedWhatsappMessages
 * Tanggung jawab: Daftar pesan yang gagal, kedaluwarsa, atau tidak pernah dikabari hasilnya. Guard role ada di route.
 */

import type { IWhatsappMessageStore } from '@/core/repositories/IWhatsappMessageStore';
import { WHATSAPP_CALLBACK_TIMEOUT_MS } from '@/core/services/whatsapp-message';
import { ok } from '@/shared-kernel/result';

export class ListFailedWhatsappMessagesUseCase {
  constructor(private readonly store: IWhatsappMessageStore) {}

  async execute({ page, limit }: { page: number; limit: number }) {
    return ok(await this.store.listFailures({
      skip: (page - 1) * limit,
      take: limit,
      noNewsSince: new Date(Date.now() - WHATSAPP_CALLBACK_TIMEOUT_MS),
    }));
  }
}
