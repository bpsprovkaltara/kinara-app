/**
 * Modul: Repository: IAnggotaRKAnggotaRepository.ts
 * Tanggung jawab: Kontrak akses data Anggota RKAnggota Repository (implementasi di infrastructure).
 */

import { AnggotaRKAnggota } from '../entities/AnggotaRKAnggota';

export interface AddAnggotaRKAnggotaDTO {
  rkAnggotaId: string;
  pegawaiIds: string[];
}

export interface IAnggotaRKAnggotaRepository {
  add(data: AddAnggotaRKAnggotaDTO): Promise<{
    anggota: AnggotaRKAnggota[];
    addedPegawaiIds: string[];
  }>;
  remove(rkAnggotaId: string, pegawaiId: string): Promise<void>;
  list(rkAnggotaId: string): Promise<AnggotaRKAnggota[]>;
  exists(rkAnggotaId: string, pegawaiId: string): Promise<boolean>;
}
