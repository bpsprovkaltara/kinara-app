import { Tim } from '../../entities/Tim';
import { ITimRepository } from '../../repositories/ITimRepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';

export interface CreateTimRequest {
  name: string;
  description?: string;
  isActive?: boolean;
  ikuIds: string[];
}

type CreateTimValue = { tim: Tim };
type CreateTimResponse = Result<CreateTimValue, AppError> & {
  success: boolean;
  tim?: Tim;
  error?: string;
};

export class CreateTimUseCase {
  constructor(private timRepository: ITimRepository) { }

  async execute(request: CreateTimRequest): Promise<CreateTimResponse> {
    try {
      const tim = await this.timRepository.create(request);
      return { ...ok({ tim }), success: true, tim } as CreateTimResponse;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create tim';
      return { ...err(new AppError('APPLICATION_ERROR', message)), success: false, error: message } as CreateTimResponse;
    }
  }
}
