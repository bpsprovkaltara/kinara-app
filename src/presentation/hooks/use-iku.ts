/**
 * React Query Hooks: IKU (Indikator Kinerja Utama)
 *
 * Custom hooks for IKU data fetching and mutations.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost, apiPatch, apiDelete } from '@/shared/lib/api-client';

// Types
export interface IKUData {
  id: string;
  periodeId: string;
  timId?: string | null;
  code: string;
  name: string;
  description?: string;
  target: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  // Optional relations
  tim?: { id: string; name: string };
  periode?: { id: string; name: string; year: number };
  _count?: {
    rkKetua?: number;
  };
}

export type IKU = IKUData;

export interface IKUFilters {
  periodeId?: string;
  timId?: string;
  search?: string;
  page?: string | number;
  limit?: string | number;
}

export interface IKUListResponse {
  data: IKUData[];
  total: number;
}

// Query Keys
const ikuKeys = {
  all: ['iku'] as const,
  lists: () => [...ikuKeys.all, 'list'] as const,
  list: (filters: IKUFilters) => [...ikuKeys.lists(), filters] as const,
  details: () => [...ikuKeys.all, 'detail'] as const,
  detail: (id: string) => [...ikuKeys.details(), id] as const,
};

// Query Hooks
/** Hook React Query: useIKUList. */
export function useIKUList(filters: IKUFilters = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ikuKeys.list(filters),
    enabled: options.enabled,
    queryFn: () => {
      const params: Record<string, string> = {};
      if (filters.periodeId) params.periodeId = filters.periodeId;
      if (filters.timId) params.timId = filters.timId;
      if (filters.search) params.search = filters.search;
      if (filters.page) params.page = String(filters.page);
      if (filters.limit) params.limit = String(filters.limit);
      return apiGet<IKUData[]>('/iku', params);
    },
  });
}

/** Hook React Query: useIKU. */
export function useIKU(id: string) {
  return useQuery({
    queryKey: ikuKeys.detail(id),
    queryFn: () => apiGet<IKUData>(`/iku/${id}`),
    enabled: !!id,
  });
}

// Mutation Hooks
/** Hook React Query: useCreateIKU. */
export function useCreateIKU() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiPost<IKUData>('/iku', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ikuKeys.lists() });
    },
  });
}

/** Hook React Query: useUpdateIKU. */
export function useUpdateIKU() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Record<string, unknown> & { id: string }) =>
      apiPatch<IKUData>(`/iku/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ikuKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: ikuKeys.detail(variables.id),
      });
    },
  });
}

/** Hook React Query: useDeleteIKU. */
export function useDeleteIKU() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/iku/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ikuKeys.lists() });
    },
  });
}
