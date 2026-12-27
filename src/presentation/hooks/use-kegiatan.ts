/**
 * Modul: Hook: use-kegiatan.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk kegiatan.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

interface Kegiatan {
  id: string;
  proyekId: string;
  code: string;
  name: string;
  description?: string;
  lokasi?: string;
  output?: string;
  metode?: string;
  catatan?: string;
  startDate?: string;
  endDate?: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  proyek?: { id: string; code: string; name: string };
  rkAnggotaCount?: number;
}

/** null menghapus isian di server; undefined membiarkannya. */
type UpdateKegiatanPayload = { id: string } & {
  [K in keyof Omit<Kegiatan, "id">]?: Kegiatan[K] | null;
};

interface KegiatanFilters {
  proyekId?: string;
  timId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

const keys = {
  all: ["kegiatan"] as const,
  lists: () => [...keys.all, "list"] as const,
  list: (filters: KegiatanFilters) => [...keys.lists(), filters] as const,
  details: () => [...keys.all, "detail"] as const,
  detail: (id: string) => [...keys.details(), id] as const,
  rkAnggota: (id: string) => [...keys.all, "rk-anggota", id] as const,
};

interface KegiatanRKAnggotaJoin {
  id: string;
  kegiatanId: string;
  rkAnggotaId: string;
}

/** Hook React Query: useKegiatanList. */
export function useKegiatanList(filters: KegiatanFilters = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () =>
      apiGet<Kegiatan[]>("/kegiatan", filters as Record<string, any>),
    enabled: options.enabled,
  });
}

/** Hook React Query: useKegiatan. */
export function useKegiatan(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiGet<Kegiatan>(`/kegiatan/${id}`),
    enabled: !!id,
  });
}

/** Hook React Query: useCreateKegiatan. */
export function useCreateKegiatan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Kegiatan>) =>
      apiPost<Kegiatan>("/kegiatan", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: useUpdateKegiatan. */
export function useUpdateKegiatan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: UpdateKegiatanPayload) =>
      apiPatch<Kegiatan>(`/kegiatan/${id}`, data),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.detail(v.id) });
    },
  });
}

/** Hook React Query: useDeleteKegiatan. */
export function useDeleteKegiatan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/kegiatan/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: useKegiatanRKAnggotaList. */
export function useKegiatanRKAnggotaList(kegiatanId: string) {
  return useQuery({
    queryKey: keys.rkAnggota(kegiatanId),
    queryFn: () =>
      apiGet<KegiatanRKAnggotaJoin[]>(`/kegiatan/${kegiatanId}/rk-anggota`),
    enabled: !!kegiatanId,
  });
}

/** Hook React Query: useAssignRKAnggota. */
export function useAssignRKAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      kegiatanId,
      rkAnggotaIds,
    }: {
      kegiatanId: string;
      rkAnggotaIds: string[];
    }) =>
      apiPost<KegiatanRKAnggotaJoin[]>(`/kegiatan/${kegiatanId}/rk-anggota`, {
        rkAnggotaIds,
      }),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.rkAnggota(v.kegiatanId) });
    },
  });
}

/** Hook React Query: useUnassignRKAnggota. */
export function useUnassignRKAnggota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      kegiatanId,
      rkAnggotaId,
    }: {
      kegiatanId: string;
      rkAnggotaId: string;
    }) => apiDelete(`/kegiatan/${kegiatanId}/rk-anggota/${rkAnggotaId}`),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.rkAnggota(v.kegiatanId) });
    },
  });
}
