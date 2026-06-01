/**
 * Modul: Hook: use-proyek.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk proyek.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

// --- Types ---

export interface ProyekRKKetua {
  id: string;
  code: string;
  name: string;
  tim: { id: string; name: string; anggota?: { pegawaiId: string }[] };
  ikiJpt?: { id: string; code: string; name: string };
}

export interface ProyekPIC {
  id: string;
  namaLengkap: string;
  jabatan: string;
}

export interface Proyek {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  status: string;
  rkKetuaId: string;
  picId: string;
  startDate?: string | null;
  endDate?: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  // Relations
  rkKetua?: ProyekRKKetua;
  pic?: ProyekPIC;
  _count?: { rkAnggota: number };
}

export interface CreateProyekInput {
  rkKetuaId: string;
  picId: string;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
}

export interface UpdateProyekInput {
  name?: string;
  description?: string;
  status?: string;
  picId?: string;
  startDate?: string | null;
  endDate?: string | null;
}

export interface ProyekFilters {
  rkKetuaId?: string;
  picId?: string;
  search?: string;
  status?: string;
  page?: string;
  limit?: string;
}

// --- Query Keys ---

const keys = {
  all: ["proyek"] as const,
  lists: () => [...keys.all, "list"] as const,
  list: (filters: ProyekFilters) => [...keys.lists(), filters] as const,
  details: () => [...keys.all, "detail"] as const,
  detail: (id: string) => [...keys.details(), id] as const,
};

// --- Query Hooks ---

/** Hook React Query: useProyekList. */
export function useProyekList(filters: ProyekFilters = {}) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () =>
      apiGet<Proyek[]>("/proyek", filters as Record<string, string>),
  });
}

/** Hook React Query: useProyek. */
export function useProyek(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiGet<Proyek>(`/proyek/${id}`),
    enabled: !!id,
  });
}

// --- Mutation Hooks ---

/** Hook React Query: useCreateProyek. */
export function useCreateProyek() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProyekInput) => apiPost<Proyek>("/proyek", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

/** Hook React Query: useUpdateProyek. */
export function useUpdateProyek() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: UpdateProyekInput & { id: string }) =>
      apiPatch<Proyek>(`/proyek/${id}`, data),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.detail(v.id) });
    },
  });
}

/** Hook React Query: useDeleteProyek. */
export function useDeleteProyek() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/proyek/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}
