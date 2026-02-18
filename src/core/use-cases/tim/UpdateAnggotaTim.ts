import { AnggotaTim } from '../../entities/AnggotaTim';
import { IAnggotaTimRepository } from '../../repositories/IAnggotaTimRepository';

export interface UpdateAnggotaTimRequest {
  id: string;
  isKetua: boolean;
}

export interface UpdateAnggotaTimResponse {
  success: boolean;
  anggotaTim?: AnggotaTim;
  error?: string;
}

export class UpdateAnggotaTimUseCase {
  constructor(private anggotaTimRepository: IAnggotaTimRepository) {}

  async execute(request: UpdateAnggotaTimRequest): Promise<UpdateAnggotaTimResponse> {
    try {
      const existing = await this.anggotaTimRepository.findById(request.id);
      if (!existing) {
        return { success: false, error: 'Anggota tim tidak ditemukan' };
      }

      // If setting as ketua, demote existing ketua first (only one ketua allowed)
      if (request.isKetua) {
        const allMembers = await this.anggotaTimRepository.findAll({ timId: existing.timId });
        for (const member of allMembers) {
          if (member.isKetua && member.id !== request.id) {
            await this.anggotaTimRepository.update(member.id, { isKetua: false });
          }
        }
      }

      const anggotaTim = await this.anggotaTimRepository.update(request.id, {
        isKetua: request.isKetua,
      });

      return { success: true, anggotaTim };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Gagal mengubah role anggota tim',
      };
    }
  }
}
