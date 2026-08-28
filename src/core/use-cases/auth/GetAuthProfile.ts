/**
 * Use Case: GetAuthProfile
 *
 * Profil bootstrap mobile (GET /api/v1/auth/me): membaca data Pegawai
 * terbaru untuk user session. Hanya user aktif dengan pegawai AKTIF yang
 * lolos — klausa where/select dipindahkan verbatim dari route lama.
 */

import { ok, err } from '@/shared-kernel/result';
import { unexpectedDomainError } from '@/core/errors/domain-error';
import type { AuthProfileRecord, UserProfileReader } from '@/core/ports/database';

/** Use case read-only profil user untuk endpoint auth/me. */
export class GetAuthProfileUseCase {
  constructor(private database: UserProfileReader) {}

  /**
   * Mengembalikan profil user aktif, atau null bila user/pegawai tidak
   * memenuhi filter aktif (route menerjemahkan null menjadi 401).
   */
  async execute(userId: string) {
    try {
      const user = await this.database.user.findFirst({
        where: { id: userId, deletedAt: null, isActive: true, pegawai: { deletedAt: null, status: 'AKTIF' } },
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          pegawai: {
            select: {
              id: true,
              nip: true,
              namaLengkap: true,
              jabatan: true,
              role: true,
              unitKerja: { select: { id: true, code: true, name: true } },
            },
          },
        },
      });
      return ok<AuthProfileRecord | null>(user?.pegawai ? user : null);
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed to load auth profile'));
    }
  }
}
