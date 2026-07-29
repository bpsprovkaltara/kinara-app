/**
 * Modul: Use case: BulkCreateAktivitas
 * Tanggung jawab: Delegasi massal aktivitas (ketua → anggota) via port executor.
 * Transaksi Prisma tinggal di infrastructure; core hanya memanggil port.
 */

import { err, ok, type Result } from '@/shared-kernel/result';
import {
  DomainError,
  unexpectedDomainError,
  type DomainError as DomainErrorType,
} from '@/core/errors/domain-error';

/** Konteks requester untuk otorisasi di dalam executor infra. */
export type BulkDelegasiRequester = {
  pegawaiId: string;
  isAdmin: boolean;
};

/** Task input sudah tervalidasi Zod di boundary HTTP. */
export type BulkDelegasiTaskInput = {
  rkAnggotaId?: string;
  pegawaiId?: string;
  kegiatanId?: string | null;
  siklusId?: string | null;
  kategoriPekerjaanId?: string | null;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  output?: string;
  jumlahTarget?: number;
  satuanTarget?: string;
  buktiUrl?: string | null;
  buktiFilePath?: string | null;
  startDate?: string;
  dueDate?: string;
  sortOrder?: number;
};

export type NewAssignmentMetadata = {
  rkAnggotaId: string;
  aktivitasId?: string;
  pegawaiIds: string[];
};

export type BulkDelegasiExecutionResult = {
  data: unknown[];
  assignments: NewAssignmentMetadata[];
};

/** Port: implementasi di infrastructure (Prisma transaction). */
export interface IBulkDelegasiAktivitasExecutor {
  execute(
    tasks: BulkDelegasiTaskInput[],
    requester: BulkDelegasiRequester,
  ): Promise<BulkDelegasiExecutionResult>;
}

export interface BulkCreateAktivitasRequest {
  tasks: BulkDelegasiTaskInput[];
  requester: BulkDelegasiRequester;
}

/**
 * Use case thin: executor menangani resolve RK + create many dalam transaksi.
 */
export class BulkCreateAktivitasUseCase {
  constructor(private readonly executor: IBulkDelegasiAktivitasExecutor) {}

  async execute(
    req: BulkCreateAktivitasRequest,
  ): Promise<Result<BulkDelegasiExecutionResult, DomainErrorType>> {
    try {
      return ok(await this.executor.execute(req.tasks, req.requester));
    } catch (error) {
      if (error instanceof DomainError) {
        return err(error);
      }
      return err(unexpectedDomainError(error, 'Failed to bulk create aktivitas'));
    }
  }
}
