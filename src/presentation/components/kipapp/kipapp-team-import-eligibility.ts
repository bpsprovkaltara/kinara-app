/**
 * Modul: Helper kelayakan UI impor KIPAPP kontekstual per tim.
 * Tanggung jawab: Menentukan apakah tombol "Impor dari KIPAPP" boleh tampil untuk sebuah tim:
 * - Tim harus aktif dan bertaut KIPAPP (`kipappTimId` terisi).
 * - User adalah Kepala/Bagian Umum, ATAU Ketua Tim aktif pada tim tersebut.
 * - Anggota biasa (`isKetua = false`) dan tim lokal tanpa `kipappTimId` disembunyikan.
 */

import type { Tim } from '@/presentation/hooks/use-tim';

export interface EligibleKipappTim {
  id: string;
  name: string;
  kipappTimId: string;
}

export function canUserImportKipappForTim(
  tim: Pick<Tim, 'isActive' | 'kipappTimId' | 'anggota'>,
  currentPegawaiId: string | null | undefined,
  isAdminUser: boolean,
): boolean {
  if (!tim.isActive || !tim.kipappTimId || tim.kipappTimId.trim().length === 0) {
    return false;
  }
  if (isAdminUser) {
    return true;
  }
  if (!currentPegawaiId) {
    return false;
  }
  return Boolean(
    tim.anggota?.some((anggota) => anggota.isKetua && anggota.pegawai?.id === currentPegawaiId),
  );
}

export function filterEligibleKipappTims(
  timList: Tim[],
  currentPegawaiId: string | null | undefined,
  isAdminUser: boolean,
): EligibleKipappTim[] {
  return timList
    .filter((tim) => canUserImportKipappForTim(tim, currentPegawaiId, isAdminUser))
    .map((tim) => ({
      id: tim.id,
      name: tim.name,
      kipappTimId: tim.kipappTimId!.trim(),
    }));
}
