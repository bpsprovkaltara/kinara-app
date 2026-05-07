import { IKegiatanRKAnggotaRepository } from '../../repositories/IKegiatanRKAnggotaRepository';
import { KegiatanRKAnggota } from '../../entities/KegiatanRKAnggota';

export interface AssignRKAnggotaRequest {
  kegiatanId: string;
  rkAnggotaIds: string[];
}
export interface AssignRKAnggotaResponse {
  success: boolean;
  data?: KegiatanRKAnggota[];
  error?: string;
}

export class AssignRKAnggotaUseCase {
  constructor(private repo: IKegiatanRKAnggotaRepository) {}

  async execute(req: AssignRKAnggotaRequest): Promise<AssignRKAnggotaResponse> {
    try {
      const data = await this.repo.assign(req);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to assign RK Anggota',
      };
    }
  }
}
