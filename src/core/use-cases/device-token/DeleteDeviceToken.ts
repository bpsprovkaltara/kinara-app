/**
 * Modul: Use case penghapusan device token.
 * Tanggung jawab: Mencabut token hanya bila masih dimiliki pegawai session.
 */

import type { IDeviceTokenRepository } from '@/core/repositories/IDeviceTokenRepository';
import { err, ok } from '@/shared-kernel/result';
import { DomainError } from '@/core/errors/domain-error';

export interface DeleteDeviceTokenInput {
  pegawaiId: string;
  token: string;
}

/** Penghapusan aman yang tidak mengungkap pemilik token lain. */
export class DeleteDeviceTokenUseCase {
  constructor(private readonly repository: IDeviceTokenRepository) {}

  async execute(input: DeleteDeviceTokenInput) {
    try {
      const deleted = await this.repository.deleteOwnedToken(input);
      return ok({ deleted });
    } catch {
      return err(new DomainError('APPLICATION_ERROR', 'Gagal mencabut perangkat'));
    }
  }
}
