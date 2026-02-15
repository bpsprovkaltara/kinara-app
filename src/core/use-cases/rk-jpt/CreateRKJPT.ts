import { RKJPT } from '../../entities/RKJPT';
import { IRKJPTRepository, CreateRKJPTDTO } from '../../repositories/IRKJPTRepository';

export interface CreateRKJPTRequest {
  pegawaiId: string;
  organizationId: string;
  periodeId: string;
  unitKerjaId: string;
  code: string;
  name: string;
  description?: string;
  sortOrder?: number;
}

export interface CreateRKJPTResponse {
  success: boolean;
  rkjpt?: RKJPT;
  error?: string;
}

export class CreateRKJPTUseCase {
  constructor(private rkjptRepository: IRKJPTRepository) {}

  async execute(request: CreateRKJPTRequest): Promise<CreateRKJPTResponse> {
    try {
      const codeExists = await this.rkjptRepository.codeExists(
        request.pegawaiId,
        request.periodeId,
        request.code
      );

      if (codeExists) {
        return {
          success: false,
          error: 'RKJPT code already exists for this pegawai in this periode'
        };
      }

      const rkjpt = await this.rkjptRepository.create(request);
      return { success: true, rkjpt };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create RKJPT'
      };
    }
  }
}
