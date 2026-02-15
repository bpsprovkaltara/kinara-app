import { RKKetua } from '../entities/RKKetua';

export interface CreateRKKetuaDTO {
  ikiJptId: string;
  timId: string;
  code: string;
  name: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export interface UpdateRKKetuaDTO {
  name?: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export interface RKKetuaFilters {
  ikiJptId?: string;
  timId?: string;
  includeDeleted?: boolean;
}

export interface IRKKetuaRepository {
  create(data: CreateRKKetuaDTO): Promise<RKKetua>;
  findById(id: string): Promise<RKKetua | null>;
  findAll(filters?: RKKetuaFilters): Promise<RKKetua[]>;
  update(id: string, data: UpdateRKKetuaDTO): Promise<RKKetua>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<RKKetua>;
  codeExists(ikiJptId: string, code: string, excludeId?: string): Promise<boolean>;
  count(filters?: RKKetuaFilters): Promise<number>;
}
