import { IKIJPT } from '../entities/IKIJPT';

export interface CreateIKIJPTDTO {
  rkJptId: string;
  timId?: string;
  organizationId: string;
  periodeId: string;
  code: string;
  name: string;
  description?: string;
  target: number;
  sortOrder?: number;
}

export interface UpdateIKIJPTDTO {
  name?: string;
  description?: string;
  target?: number;
  sortOrder?: number;
}

export interface IKIJPTFilters {
  rkJptId?: string;
  organizationId?: string;
  periodeId?: string;
  includeDeleted?: boolean;
}

export interface IIKIJPTRepository {
  create(data: CreateIKIJPTDTO): Promise<IKIJPT>;
  findById(id: string): Promise<IKIJPT | null>;
  findAll(filters: IKIJPTFilters): Promise<IKIJPT[]>;
  update(id: string, data: UpdateIKIJPTDTO): Promise<IKIJPT>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<IKIJPT>;
  codeExists(rkJptId: string, code: string, excludeId?: string): Promise<boolean>;
  count(filters: IKIJPTFilters): Promise<number>;
}
