/**
 * Modul: Hook: use-kategori-pekerjaan.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk kategori pekerjaan.
 */

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/shared/lib/api-client';

export interface KategoriPekerjaanDTO {
  id: string;
  kode: string;
  nama: string;
  deskripsi?: string | null;
  defaultJenisBukti: string;
  wajibFile: boolean;
  wajibLink: boolean;
  minLampiran: number;
  isActive: boolean;
}

/** Hook React Query: useKategoriPekerjaan. */
export function useKategoriPekerjaan(search?: string) {
  return useQuery({
    queryKey: ['kategori-pekerjaan', search],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      const res = await apiGet<KategoriPekerjaanDTO[]>(
        `/kategori-pekerjaan?${params}`,
      );
      return res.data ?? [];
    },
  });
}
