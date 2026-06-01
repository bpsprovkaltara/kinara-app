/**
 * Modul: Repository: IKegiatanRKAnggotaRepository.ts
 * Tanggung jawab: Kontrak akses data Kegiatan RKAnggota Repository (implementasi di infrastructure).
 */

import { KegiatanRKAnggota } from '../entities/KegiatanRKAnggota';

export interface AssignRKAnggotaDTO {
  kegiatanId: string;
  rkAnggotaIds: string[];
}

export interface IKegiatanRKAnggotaRepository {
  assign(data: AssignRKAnggotaDTO): Promise<KegiatanRKAnggota[]>;
  unassign(kegiatanId: string, rkAnggotaId: string): Promise<void>;
  listByKegiatan(kegiatanId: string): Promise<KegiatanRKAnggota[]>;
  listByRKAnggota(rkAnggotaId: string): Promise<KegiatanRKAnggota[]>;
  findById(id: string): Promise<KegiatanRKAnggota | null>;
  findByPair(kegiatanId: string, rkAnggotaId: string): Promise<KegiatanRKAnggota | null>;
}
