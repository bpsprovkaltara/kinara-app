/**
 * Modul: Use case: CreateIKU
 * Tanggung jawab: Operasi bisnis Create IKU pada domain iku.
 */

import { IKU } from '../../entities/IKU';
import { IIKURepository, CreateIKUDTO } from '../../repositories/IIKURepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { ConflictError } from '@/application/errors/ConflictError';
import { AppError } from '@/application/errors/AppError';

export interface CreateIKURequest extends CreateIKUDTO {}

type CreateIKUValue = { iku: IKU };
type CreateIKUResponse = Result<CreateIKUValue, AppError> & {
  success: boolean;
  iku?: IKU;
  error?: string;
};

/** Use case: CreateIKUUseCase. */
export class CreateIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  /** Menjalankan logika use case. */
  async execute(request: CreateIKURequest): Promise<CreateIKUResponse> {
    try {
      // Only validate if code is provided (otherwise auto-generated in repo)
      if (request.code) {
        const codeExists = await this.ikuRepository.codeExists(
          request.periodeId,
          request.code
        );

        if (codeExists) {
          return {
            ...err(new ConflictError('IKU code already exists in this period')),
            success: false,
            error: 'IKU code already exists in this period',
          } as CreateIKUResponse;
        }
      }

      const iku = await this.ikuRepository.create(request);
      return { ...ok({ iku }), success: true, iku } as CreateIKUResponse;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create IKU';
      return {
        ...err(new AppError('APPLICATION_ERROR', message)),
        success: false,
        error: message,
      } as CreateIKUResponse;
    }
  }
}
