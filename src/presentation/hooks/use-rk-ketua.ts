/**
 * Modul: Hook: use-rk-ketua.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk rk ketua.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

export interface RKKetua {
  id: string;
  code: string;
  name: string;
  description?: string;
  status: string;
  sortOrder: number;
  ikuId: string;
  timId: string;
  iku?: { id: string; code: string; name: string } | null;
  tim?: { id: string; name: string } | null;
  _count?: { proyek: number };
  createdAt: string;
  updatedAt: string;
}

export interface RKKetuaFilters {
  ikuId?: string;
  timId?: string;
}

export interface RKKetuaListResponse {
  data: RKKetua[];
  total: number;
}

const keys = {
  all: ["rk-ketua"] as const,
  lists: () => [...keys.all, "list"] as const,
  list: (filters: RKKetuaFilters) => [...keys.lists(), filters] as const,
  details: () => [...keys.all, "detail"] as const,
  detail: (id: string) => [...keys.details(), id] as const,
};

/** Hook React Query: useRKKetuaList. */
export function useRKKetuaList(filters: RKKetuaFilters = {}) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () => apiGet<RKKetua[]>("/rk-ketua", filters as Record<string, string>),
  });
}

/** Hook React Query: useRKKetua. */
export function useRKKetua(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiGet<RKKetua>(`/rk-ketua/${id}`),
    enabled: !!id,
  });
}

/** Hook React Query: useCreateRKKetua. */
export function useCreateRKKetua() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<RKKetua>) => apiPost<RKKetua>("/rk-ketua", data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: keys.lists() }); },
  });
}

/** Hook React Query: useUpdateRKKetua. */
export function useUpdateRKKetua() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<RKKetua> & { id: string }) => apiPatch<RKKetua>(`/rk-ketua/${id}`, data),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.detail(v.id) });
    },
  });
}

/** Hook React Query: useDeleteRKKetua. */
export function useDeleteRKKetua() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/rk-ketua/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: keys.lists() }); },
  });
}
