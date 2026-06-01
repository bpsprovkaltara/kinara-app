/**
 * Modul: Repository: IAktivitasLampiranRepository.ts
 * Tanggung jawab: Kontrak akses data Aktivitas Lampiran Repository (implementasi di infrastructure).
 */

import { AktivitasLampiran } from '../entities/AktivitasLampiran';

export interface CreateLampiranDTO {
  aktivitasId: string;
  jenis: string;
  judul: string;
  url?: string;
  filePath?: string;
  originalFileName?: string;
  mimeType?: string;
  sizeBytes?: bigint;
  uploadedById?: string;
}

export interface IAktivitasLampiranRepository {
  create(data: CreateLampiranDTO): Promise<AktivitasLampiran>;
  findById(id: string): Promise<AktivitasLampiran | null>;
  findByAktivitasId(aktivitasId: string): Promise<AktivitasLampiran[]>;
  save(entity: AktivitasLampiran): Promise<AktivitasLampiran>;
  softDelete(id: string): Promise<void>;
  countApprovedByAktivitas(aktivitasId: string): Promise<number>;
  countPendingByAktivitas(aktivitasId: string): Promise<number>;
  hasRejectedByAktivitas(aktivitasId: string): Promise<boolean>;
}
