/**
 * Use Case: GetRencanaKinerjaHierarchy
 *
 * Agregat read-only yang mengambil hierarki lengkap rencana kinerja
 * (IKU → Tim → RKKetua → Proyek → RKAnggota) untuk satu periode.
 * Dipakai oleh route GET /api/v1/rencana-kinerja.
 */

import { IIKURepository } from '@/core/repositories/IIKURepository';
import { ok, err } from '@/shared-kernel/result';
import { unexpectedDomainError } from '@/core/errors/domain-error';

/** Input use case: periodeId wajib diisi. */
export interface GetRencanaKinerjaHierarchyInput {
  periodeId: string;
}

/** Use case agregat read-only untuk hierarki rencana kinerja. */
export class GetRencanaKinerjaHierarchyUseCase {
  constructor(private repo: IIKURepository) {}

  async execute(input: GetRencanaKinerjaHierarchyInput) {
    try {
      const data = await this.repo.findRencanaKinerjaHierarchy(input.periodeId);
      return ok(data);
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed to load rencana kinerja hierarchy'));
    }
  }
}
