import { IKIAnggota } from '../../entities/IKIAnggota';
import { IIKIAnggotaRepository, CreateIKIAnggotaDTO } from '../../repositories/IIKIAnggotaRepository';

export interface CreateIKIAnggotaRequest {
  rkAnggotaId: string;
  code: string;
  name: string;
  description?: string;
  bobot: number;
  sortOrder?: number;
}

export interface CreateIKIAnggotaResponse {
  success: boolean;
  ikiAnggota?: IKIAnggota;
  error?: string;
}

export class CreateIKIAnggotaUseCase {
  constructor(private ikiAnggotaRepository: IIKIAnggotaRepository) {}

  async execute(request: CreateIKIAnggotaRequest): Promise<CreateIKIAnggotaResponse> {
    try {
      const ikiAnggota = await this.ikiAnggotaRepository.create(request);
      return { success: true, ikiAnggota };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create iki anggota',
      };
    }
  }
}
