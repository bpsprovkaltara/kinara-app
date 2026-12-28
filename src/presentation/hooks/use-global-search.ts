/**
 * Modul: Hook: use-global-search.ts
 * Tanggung jawab: Data fetching TanStack Query untuk pencarian global topbar
 *   (`GET /api/v1/search`).
 */

import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/shared/lib/api-client";
import {
  MIN_ENTITY_QUERY_LENGTH,
  type GlobalSearchResponse,
} from "@/presentation/components/layout/global-search-helpers";

const keys = {
  all: ["global-search"] as const,
  query: (q: string) => [...keys.all, q.toLowerCase()] as const,
};

/**
 * Hasil pencarian global untuk kueri yang sudah di-debounce. Kueri pendek tidak
 * memanggil API. Hasil disimpan sebentar agar mengetik ulang kueri yang sama
 * tidak memicu permintaan baru.
 */
export function useGlobalSearch(query: string) {
  const q = query.trim();
  return useQuery({
    queryKey: keys.query(q),
    queryFn: async () => (await apiGet<GlobalSearchResponse>("/search", { q })).data ?? {},
    enabled: q.length >= MIN_ENTITY_QUERY_LENGTH,
    staleTime: 30_000,
    retry: false,
  });
}
