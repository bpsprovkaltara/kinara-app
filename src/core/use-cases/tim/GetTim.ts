import { Tim } from '../../entities/Tim';
import { ITimRepository } from '../../repositories/ITimRepository';

export interface GetTimRequest {
  id: string;
}

export interface GetTimResponse {
  success: boolean;
  tim?: Tim;
  error?: string;
}

export class GetTimUseCase {
  constructor(private timRepository: ITimRepository) {}

  async execute(request: GetTimRequest): Promise<GetTimResponse> {
    try {
      const tim = await this.timRepository.findById(request.id);
      if (!tim) return { success: false, error: 'Tim not found' };
      if (tim.isDeleted) return { success: false, error: 'Tim not found' };
      return { success: true, tim };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to get tim' };
    }
  }
}
