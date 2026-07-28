/**
 * Modul: Use case registrasi device token.
 * Tanggung jawab: Mendaftarkan atau memindahkan kepemilikan token ke pegawai session.
 */

import type { IDeviceTokenRepository, DevicePlatformValue } from '@/core/repositories/IDeviceTokenRepository';
import { err, ok } from '@/shared-kernel/result';
import { DomainError } from '@/core/errors/domain-error';

export interface RegisterDeviceTokenInput {
  pegawaiId: string;
  token: string;
  platform: DevicePlatformValue;
}

/** Registrasi idempoten berdasarkan nilai token unik. */
export class RegisterDeviceTokenUseCase {
  constructor(private readonly repository: IDeviceTokenRepository) {}

  async execute(input: RegisterDeviceTokenInput) {
    try {
      return ok(await this.repository.upsertForPegawai(input));
    } catch {
      return err(new DomainError('APPLICATION_ERROR', 'Gagal mendaftarkan perangkat'));
    }
  }
}
