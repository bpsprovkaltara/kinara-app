/**
 * Modul: Hook: use-bahan.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk bahan.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

export interface BahanData {
  id: string;
  unitKerjaId: string;
  judul: string;
  deskripsi?: string | null;
  url?: string | null;
  filePath?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  unitKerja?: { id: string; code: string; name: string };
}

export interface BahanLinkData {
  id: string;
  bahanId: string;
  catatan?: string | null;
  addedAt: string;
  bahan: BahanData;
}

export interface BahanFilters {
  unitKerjaId?: string;
  tag?: string;
  search?: string;
  page?: number | string;
  limit?: number | string;
}

const keys = {
  all: ["bahan"] as const,
  lists: () => [...keys.all, "list"] as const,
  list: (filters: BahanFilters) => [...keys.lists(), filters] as const,
  proyek: (proyekId: string) => [...keys.all, "proyek", proyekId] as const,
  kegiatan: (kegiatanId: string) => [...keys.all, "kegiatan", kegiatanId] as const,
};

/** Hook React Query: useBahanList. */
export function useBahanList(filters: BahanFilters = {}) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () => apiGet<BahanData[]>("/bahan", filters as Record<string, string | undefined>),
  });
}

/** Hook React Query: useBahanTags. */
export function useBahanTags(unitKerjaId?: string, search?: string) {
  return useQuery({
    queryKey: [...keys.all, "tags", unitKerjaId, search] as const,
    queryFn: () =>
      apiGet<string[]>("/bahan/tags", {
        unitKerjaId,
        search: search || undefined,
      }),
    enabled: !!unitKerjaId,
    staleTime: 30_000,
    placeholderData: (previous) => previous,
  });
}

/** Hook React Query: useCreateBahan. */
export function useCreateBahan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<BahanData> & { unitKerjaId: string; judul: string }) =>
      apiPost<BahanData>("/bahan", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: useUpdateBahan. */
export function useUpdateBahan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...data
    }: {
      id: string;
      judul?: string;
      deskripsi?: string | null;
      url?: string | null;
      filePath?: string | null;
      mimeType?: string | null;
      sizeBytes?: number | null;
      tags?: string[];
    }) => apiPatch<BahanData>(`/bahan/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: useDeleteBahan. */
export function useDeleteBahan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/bahan/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: useProyekBahanList. */
export function useProyekBahanList(proyekId: string) {
  return useQuery({
    queryKey: keys.proyek(proyekId),
    queryFn: () => apiGet<BahanLinkData[]>(`/proyek/${proyekId}/bahan`),
    enabled: !!proyekId,
  });
}

/** Hook React Query: useAttachProyekBahan. */
export function useAttachProyekBahan(proyekId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { bahanId: string; catatan?: string }) =>
      apiPost<BahanLinkData>(`/proyek/${proyekId}/bahan`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.proyek(proyekId) }),
  });
}

/** Hook React Query: useDetachProyekBahan. */
export function useDetachProyekBahan(proyekId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bahanId: string) => apiDelete(`/proyek/${proyekId}/bahan/${bahanId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.proyek(proyekId) }),
  });
}

/** Hook React Query: useKegiatanBahanList. */
export function useKegiatanBahanList(kegiatanId: string) {
  return useQuery({
    queryKey: keys.kegiatan(kegiatanId),
    queryFn: () => apiGet<BahanLinkData[]>(`/kegiatan/${kegiatanId}/bahan`),
    enabled: !!kegiatanId,
  });
}

/** Hook React Query: useAttachKegiatanBahan. */
export function useAttachKegiatanBahan(kegiatanId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { bahanId: string; catatan?: string }) =>
      apiPost<BahanLinkData>(`/kegiatan/${kegiatanId}/bahan`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.kegiatan(kegiatanId) }),
  });
}

/** Hook React Query: useDetachKegiatanBahan. */
export function useDetachKegiatanBahan(kegiatanId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bahanId: string) => apiDelete(`/kegiatan/${kegiatanId}/bahan/${bahanId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.kegiatan(kegiatanId) }),
  });
}
