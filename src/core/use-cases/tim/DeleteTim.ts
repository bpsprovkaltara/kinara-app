import { ITimRepository } from '../../repositories/ITimRepository';

export interface DeleteTimRequest {
  id: string;
}

export interface DeleteTimResponse {
  success: boolean;
  error?: string;
}

export class DeleteTimUseCase {
  constructor(private timRepository: ITimRepository) {}

  async execute(request: DeleteTimRequest): Promise<DeleteTimResponse> {
    try {
      const tim = await this.timRepository.findById(request.id);
      if (!tim) return { success: false, error: 'Tim not found' };
      if (tim.isDeleted) return { success: false, error: 'Tim is already deleted' };
      await this.timRepository.softDelete(request.id);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to delete tim' };
    }
  }
}
