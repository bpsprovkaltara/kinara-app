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
  /**
   * Soft delete hanya bila status bukti masih sama dan aktivitasnya belum dikirim verifikasi;
   * `false` bila keadaan sudah berubah. Kuota unggah pegawai ikut dibebaskan.
   */
  softDeleteUnchanged(entity: AktivitasLampiran): Promise<boolean>;
  countApprovedByAktivitas(aktivitasId: string): Promise<number>;
  countPendingByAktivitas(aktivitasId: string): Promise<number>;
  hasRejectedByAktivitas(aktivitasId: string): Promise<boolean>;
}
