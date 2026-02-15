import { RKAnggota } from '../../entities/RKAnggota';
import { IRKAnggotaRepository, CreateRKAnggotaDTO } from '../../repositories/IRKAnggotaRepository';

export interface CreateRKAnggotaRequest {
  proyekId: string;
  pegawaiId: string;
  code: string;
  name: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export interface CreateRKAnggotaResponse {
  success: boolean;
  rkAnggota?: RKAnggota;
  error?: string;
}

export class CreateRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  async execute(request: CreateRKAnggotaRequest): Promise<CreateRKAnggotaResponse> {
    try {
      const rkAnggota = await this.rkAnggotaRepository.create(request);
      return { success: true, rkAnggota };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create rk anggota',
      };
    }
  }
}
