/**
 * Modul: Hook: use-anggota-tim.ts
 * Tanggung jawab: Data fetching TanStack Query untuk status keanggotaan tim pengguna saat ini.
 */

import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { apiGet } from '@/shared/lib/api-client';

/**
 * Hook React Query: useIsKetuaTim.
 * Memeriksa apakah pengguna yang sedang login adalah ketua salah satu tim aktif.
 * Memanggil GET /api/v1/anggota-tim/check-ketua.
 */
export function useIsKetuaTim() {
  const { data: session } = useSession();
  const pegawaiId = session?.user?.pegawai?.id;

  const query = useQuery({
    queryKey: ['anggota-tim', 'check-ketua', pegawaiId],
    queryFn: () => apiGet<{ isKetuaTim: boolean }>('/anggota-tim/check-ketua'),
    enabled: !!pegawaiId,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    placeholderData: (previousData) => previousData,
  });

  // check-ketua mengembalikan { isKetuaTim: boolean } langsung, bukan terbungkus { data: ... }
  const rawData = query.data as unknown as { isKetuaTim: boolean } | undefined;
  return {
    ...query,
    isKetuaTim: rawData?.isKetuaTim ?? false,
    isKetuaTimPending: !!pegawaiId && !rawData && query.isLoading,
  };
}
