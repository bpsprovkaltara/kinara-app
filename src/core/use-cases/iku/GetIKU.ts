/**
 * Modul: Use case: GetIKU
 * Tanggung jawab: Operasi bisnis Get IKU pada domain iku.
 */

import { IKU } from '../../entities/IKU';
import { IIKURepository } from '../../repositories/IIKURepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';
import { NotFoundError } from '@/application/errors/NotFoundError';

export interface GetIKURequest {
  id: string;
}

type GetIKUValue = { iku: IKU };
type GetIKUResponse = Result<GetIKUValue, AppError> & {
  success: boolean;
  iku?: IKU;
  error?: string;
};

/** Use case: GetIKUUseCase. */
export class GetIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  /** Menjalankan logika use case. */
  async execute(request: GetIKURequest): Promise<GetIKUResponse> {
    try {
      const iku = await this.ikuRepository.findById(request.id);

      if (!iku) {
        return {
          ...err(new NotFoundError('IKU not found')),
          success: false,
          error: 'IKU not found',
        } as GetIKUResponse;
      }

      return { ...ok({ iku }), success: true, iku } as GetIKUResponse;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch IKU';
      return {
        ...err(new AppError('APPLICATION_ERROR', message)),
        success: false,
        error: message,
      } as GetIKUResponse;
    }
  }
}
