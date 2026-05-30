import { IAktivitasRepository, CreateAktivitasDTO } from '@/core/repositories/IAktivitasRepository';

export class ProposeAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}
  async execute(data: CreateAktivitasDTO) {
    try {
      if (data.kegiatanId) {
        const ok = await this.repo.assertKegiatanProyekMatch(data.rkAnggotaId, data.kegiatanId);
        if (!ok) return { success: false as const, error: 'Kegiatan tidak sesuai proyek RK Anggota' };
      }
      const aktivitas = await this.repo.create({
        ...data,
        origin: 'BOTTOM_UP',
        approvalStatus: 'USULAN',
        status: 'TODO',
      });
      return { success: true as const, aktivitas };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
