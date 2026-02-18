import { AnggotaProyek } from '../../entities/AnggotaProyek';
import { IAnggotaProyekRepository } from '../../repositories/IAnggotaProyekRepository';
import { IProyekRepository } from '../../repositories/IProyekRepository';

export interface AddAnggotaProyekRequest {
  proyekId: string;
  pegawaiId: string;
  role?: string;
}

export interface AddAnggotaProyekResponse {
  success: boolean;
  anggotaProyek?: AnggotaProyek;
  error?: string;
}

export class AddAnggotaProyekUseCase {
  constructor(
    private anggotaProyekRepository: IAnggotaProyekRepository,
    private proyekRepository: IProyekRepository,
  ) {}

  async execute(request: AddAnggotaProyekRequest): Promise<AddAnggotaProyekResponse> {
    try {
      const proyek = await this.proyekRepository.findById(request.proyekId);
      if (!proyek || proyek.isDeleted) {
        return { success: false, error: 'Proyek not found' };
      }

      const existing = await this.anggotaProyekRepository.findByProyekAndPegawai(
        request.proyekId,
        request.pegawaiId,
      );
      if (existing) {
        return { success: false, error: 'Pegawai sudah menjadi anggota proyek ini' };
      }

      const anggotaProyek = await this.anggotaProyekRepository.create(request);
      return { success: true, anggotaProyek };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to add anggota proyek',
      };
    }
  }
}
