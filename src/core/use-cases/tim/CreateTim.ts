import { Tim } from '../../entities/Tim';
import { ITimRepository, CreateTimDTO } from '../../repositories/ITimRepository';

export interface CreateTimRequest {
  organizationId: string;
  name: string;
  description?: string;
  isActive?: boolean;
}

export interface CreateTimResponse {
  success: boolean;
  tim?: Tim;
  error?: string;
}

export class CreateTimUseCase {
  constructor(private timRepository: ITimRepository) {}

  async execute(request: CreateTimRequest): Promise<CreateTimResponse> {
    try {
      const tim = await this.timRepository.create(request);
      return { success: true, tim };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to create tim' };
    }
  }
}
