import { RKJPT } from '../entities/RKJPT';

export interface CreateRKJPTDTO {
  pegawaiId: string;
  organizationId: string;
  periodeId: string;
  unitKerjaId: string;
  code: string;
  name: string;
  description?: string;
  sortOrder?: number;
}

export interface UpdateRKJPTDTO {
  name?: string;
  description?: string;
  sortOrder?: number;
}

export interface RKJPTFilters {
  pegawaiId?: string;
  organizationId?: string;
  periodeId?: string;
  unitKerjaId?: string;
  includeDeleted?: boolean;
}

export interface IRKJPTRepository {
  create(data: CreateRKJPTDTO): Promise<RKJPT>;
  findById(id: string): Promise<RKJPT | null>;
  findAll(filters: RKJPTFilters): Promise<RKJPT[]>;
  update(id: string, data: UpdateRKJPTDTO): Promise<RKJPT>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<RKJPT>;
  codeExists(pegawaiId: string, periodeId: string, code: string, excludeId?: string): Promise<boolean>;
  count(filters: RKJPTFilters): Promise<number>;
}
