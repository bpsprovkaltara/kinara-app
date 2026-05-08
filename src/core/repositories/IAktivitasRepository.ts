import { Aktivitas } from '../entities/Aktivitas';

export interface CreateAktivitasDTO {
  kegiatanRKAnggotaId: string;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  jenisAktivitas?: string;
  jumlahTarget?: number;
  satuanTarget?: string;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date;
  dueDate?: Date;
  sortOrder?: number;
}

export interface UpdateAktivitasDTO {
  code?: string;
  name?: string;
  description?: string;
  status?: string;
  jenisAktivitas?: string | null;
  jumlahTarget?: number | null;
  satuanTarget?: string | null;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date | null;
  dueDate?: Date | null;
  completedAt?: Date | null;
  sortOrder?: number;
}

export interface AktivitasFilters {
  kegiatanRKAnggotaId?: string;
  rkAnggotaId?: string;
  kegiatanId?: string;
  status?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IAktivitasRepository {
  create(data: CreateAktivitasDTO): Promise<Aktivitas>;
  findById(id: string): Promise<Aktivitas | null>;
  findAll(filters?: AktivitasFilters): Promise<Aktivitas[]>;
  update(id: string, data: UpdateAktivitasDTO): Promise<Aktivitas>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<Aktivitas>;
  codeExists(
    kegiatanRKAnggotaId: string,
    code: string,
    excludeId?: string,
  ): Promise<boolean>;
  generateNextCode(kegiatanRKAnggotaId: string): Promise<string>;
  createMany(data: CreateAktivitasDTO[]): Promise<Aktivitas[]>;
  count(filters?: AktivitasFilters): Promise<number>;
}
