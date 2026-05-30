import { IAktivitasLampiranRepository, CreateLampiranDTO } from '@/core/repositories/IAktivitasLampiranRepository';

export class CreateAktivitasLampiranUseCase {
  constructor(private repo: IAktivitasLampiranRepository) {}
  async execute(data: CreateLampiranDTO) {
    try {
      const lampiran = await this.repo.create(data);
      return { success: true as const, lampiran };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
