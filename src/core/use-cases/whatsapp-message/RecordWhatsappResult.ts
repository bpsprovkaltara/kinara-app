/**
 * Modul: Use case: RecordWhatsappResult
 * Tanggung jawab: Mencatat hasil akhir dari callback new-reminder yang tanda tangannya sudah diperiksa route.
 */

import { NotFoundError, type DomainError } from '@/core/errors/domain-error';
import type { IWhatsappMessageStore } from '@/core/repositories/IWhatsappMessageStore';
import { whatsappReasonCode, type WhatsappResult } from '@/core/services/whatsapp-message';
import { err, ok, type Result } from '@/shared-kernel/result';

export class RecordWhatsappResultUseCase {
  constructor(private readonly store: IWhatsappMessageStore) {}

  async execute(input: {
    notificationId: string;
    status: WhatsappResult;
    error: string | null;
  }): Promise<Result<{ recorded: true }, DomainError>> {
    const known = await this.store.recordResult(
      input.notificationId,
      input.status,
      input.error === null ? null : whatsappReasonCode(input.error),
    );
    // 404 membuat new-reminder mencoba lagi: callback bisa tiba sebelum ID-nya tersimpan.
    return known ? ok({ recorded: true }) : err(new NotFoundError('Notifikasi tidak dikenal'));
  }
}
