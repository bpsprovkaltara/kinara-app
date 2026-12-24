/**
 * Modul: Hook: use-unit-kerja.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk unit kerja.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

// --- Types ---

export interface UnitKerjaData {
  id: string;
  parentId?: string | null;
  name: string;
  code: string;
  kepalaId?: string | null;
  jenisSatker?: "PROVINSI" | "KABKOTA" | null;
  level: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  parent?: { id: string; name: string; code: string } | null;
  kepala?: { id: string; name: string } | null;
  children?: { id: string; name: string; code: string }[];
  _count?: { pegawai: number; children: number };
}

export interface CreateUnitKerjaInput {
  parentId?: string | null;
  name: string;
  code: string;
  kepalaId?: string | null;
  level?: number;
  sortOrder?: number;
}

export interface UpdateUnitKerjaInput {
  parentId?: string | null;
  name?: string;
  code?: string;
  kepalaId?: string | null;
  level?: number;
  sortOrder?: number;
}

export interface UnitKerjaFilters {
  search?: string;
  parentId?: string | null;
}

// --- Query Keys ---

const unitKerjaKeys = {
  all: ["unit-kerja"] as const,
  lists: () => [...unitKerjaKeys.all, "list"] as const,
  list: (filters: UnitKerjaFilters) => [...unitKerjaKeys.lists(), filters] as const,
  details: () => [...unitKerjaKeys.all, "detail"] as const,
  detail: (id: string) => [...unitKerjaKeys.details(), id] as const,
};

// --- Query Hooks ---

/** Hook React Query: useUnitKerjaList. */
export function useUnitKerjaList(filters: UnitKerjaFilters = {}) {
  return useQuery({
    queryKey: unitKerjaKeys.list(filters),
    queryFn: () => {
      const params: Record<string, string> = {};
      if (filters.search) params.search = filters.search;
      if (filters.parentId !== undefined) {
        params.parentId = filters.parentId === null ? "null" : filters.parentId;
      }
      return apiGet<UnitKerjaData[]>("/unit-kerja", params);
    },
  });
}

/** Hook React Query: useUnitKerja. */
export function useUnitKerja(id: string) {
  return useQuery({
    queryKey: unitKerjaKeys.detail(id),
    queryFn: () => apiGet<UnitKerjaData>(`/unit-kerja/${id}`),
    enabled: !!id,
  });
}

// --- Mutation Hooks ---

/** Hook React Query: useCreateUnitKerja. */
export function useCreateUnitKerja() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateUnitKerjaInput) =>
      apiPost<UnitKerjaData>("/unit-kerja", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: unitKerjaKeys.lists() });
    },
  });
}

/** Hook React Query: useUpdateUnitKerja. */
export function useUpdateUnitKerja() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: UpdateUnitKerjaInput & { id: string }) =>
      apiPatch<UnitKerjaData>(`/unit-kerja/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: unitKerjaKeys.lists() });
      queryClient.invalidateQueries({ queryKey: unitKerjaKeys.detail(variables.id) });
    },
  });
}

/** Hook React Query: useDeleteUnitKerja. */
export function useDeleteUnitKerja() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/unit-kerja/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: unitKerjaKeys.lists() });
    },
  });
}
