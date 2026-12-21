/**
 * Modul: Hook: use-tim.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk tim.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

// --- Types ---

export interface TimAnggotaPreview {
  id: string;
  isKetua: boolean;
  pegawai: {
    id: string;
    namaLengkap: string;
  };
}

export interface RKKetuaPreview {
  id: string;
  code: string;
  name: string;
  status: "DRAFT" | "DIAJUKAN" | "DISETUJUI" | "REVISI" | "FINAL";
}

export interface Tim {
  id: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  kipappTimId?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  // Relations from enriched API
  anggota?: TimAnggotaPreview[];
  rkKetua?: RKKetuaPreview[];
  iku?: { id: string; code: string; name: string }[];
  _count?: { rkKetua: number };
}

export interface AnggotaTim {
  id: string;
  timId: string;
  pegawaiId: string;
  isKetua: boolean;
  createdAt: string;
  updatedAt: string;
  /** Tanggal mulai keanggotaan (issue #52). */
  tanggalMulai?: string;
  /** Tanggal selesai keanggotaan — hanya terisi pada riwayat (issue #52). */
  tanggalSelesai?: string | null;
  /** Asal keanggotaan: manual atau impor KIPAPP (issue #52). */
  sumber?: "MANUAL" | "KIPAPP";
  status?: "SESUAI" | "TIDAK_AKTIF";
  catatan?: string | null;
  pegawai?: {
    id: string;
    nip: string;
    namaLengkap: string;
    jabatan: string;
  };
}

export interface CreateTimInput {
  name: string;
  description?: string;
  isActive?: boolean;
  ikuIds: string[];
  ketuaPegawaiId: string;
}

export interface UpdateTimInput {
  name?: string;
  description?: string;
  isActive?: boolean;
  ikuIds?: string[];
}

export interface TimFilters {
  search?: string;
  ketuaPegawaiId?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

// --- Query Keys ---

const timKeys = {
  all: ["tim"] as const,
  lists: () => [...timKeys.all, "list"] as const,
  list: (filters: TimFilters) => [...timKeys.lists(), filters] as const,
  details: () => [...timKeys.all, "detail"] as const,
  detail: (id: string) => [...timKeys.details(), id] as const,
  anggota: (timId: string) => [...timKeys.all, "anggota", timId] as const,
  anggotaRiwayat: (timId: string) => [...timKeys.all, "anggota-riwayat", timId] as const,
};

// --- Query Hooks ---

/** Hook React Query: useTimList. */
export function useTimList(filters: TimFilters = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: timKeys.list(filters),
    queryFn: () => {
      const params: Record<string, string> = {};
      if (filters.search) params.search = filters.search;
      if (filters.ketuaPegawaiId) params.ketuaPegawaiId = filters.ketuaPegawaiId;
      if (filters.isActive !== undefined) params.isActive = String(filters.isActive);
      if (filters.page) params.page = String(filters.page);
      if (filters.limit) params.limit = String(filters.limit);
      return apiGet<Tim[]>("/tim", params);
    },
    enabled: options.enabled,
  });
}

/** Hook React Query: useTim. */
export function useTim(id: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: timKeys.detail(id),
    queryFn: () => apiGet<Tim>(`/tim/${id}`),
    enabled: !!id && (options.enabled ?? true),
  });
}

/** Hook React Query: useAnggotaTimList. */
export function useAnggotaTimList(timId: string) {
  return useQuery({
    queryKey: timKeys.anggota(timId),
    queryFn: () => apiGet<AnggotaTim[]>(`/tim/${timId}/anggota`),
    enabled: !!timId,
  });
}

/**
 * Hook React Query: useAnggotaTimRiwayat (issue #52).
 * Riwayat anggota yang sudah keluar dari tim — endpoint sama dengan daftar
 * anggota aktif, dibedakan lewat `?riwayat=true`. `enabled` default true;
 * pemanggil biasanya hanya meng-enable saat tab/dialog riwayat dibuka agar
 * tidak fetch sia-sia.
 */
export function useAnggotaTimRiwayat(timId: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: timKeys.anggotaRiwayat(timId),
    queryFn: () => apiGet<AnggotaTim[]>(`/tim/${timId}/anggota`, { riwayat: "true" }),
    enabled: !!timId && (options.enabled ?? true),
  });
}

// --- Mutation Hooks ---

/** Hook React Query: useCreateTim. */
export function useCreateTim() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateTimInput) => apiPost<Tim>("/tim", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timKeys.lists() });
    },
  });
}

/** Hook React Query: useUpdateTim. */
export function useUpdateTim() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: UpdateTimInput & { id: string }) =>
      apiPatch<Tim>(`/tim/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: timKeys.lists() });
      queryClient.invalidateQueries({ queryKey: timKeys.detail(variables.id) });
    },
  });
}

/** Hook React Query: useDeleteTim. */
export function useDeleteTim() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/tim/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timKeys.lists() });
    },
  });
}

/** Hook React Query: useAddAnggotaTim. */
export function useAddAnggotaTim() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      timId,
      ...data
    }: {
      timId: string;
      pegawaiId: string;
      isKetua?: boolean;
    }) => apiPost<AnggotaTim>(`/tim/${timId}/anggota`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: timKeys.anggota(variables.timId),
      });
      queryClient.invalidateQueries({ queryKey: timKeys.lists() });
    },
  });
}

/** Hook React Query: useUpdateAnggotaTim. */
export function useUpdateAnggotaTim() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      timId,
      anggotaId,
      isKetua,
    }: {
      timId: string;
      anggotaId: string;
      isKetua: boolean;
    }) => apiPatch<AnggotaTim>(`/tim/${timId}/anggota/${anggotaId}`, { isKetua }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: timKeys.anggota(variables.timId),
      });
      queryClient.invalidateQueries({ queryKey: timKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: timKeys.detail(variables.timId),
      });
    },
  });
}

/**
 * Hook React Query: useUpdateAnggotaTimStatus (issue #54).
 * Ubah status lapangan (SESUAI/TIDAK_AKTIF) + catatan satu anggota tim.
 */
export function useUpdateAnggotaTimStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      timId,
      anggotaId,
      status,
      catatan,
    }: {
      timId: string;
      anggotaId: string;
      status: "SESUAI" | "TIDAK_AKTIF";
      catatan?: string | null;
    }) => apiPatch<AnggotaTim>(`/tim/${timId}/anggota/${anggotaId}/status`, { status, catatan }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: timKeys.anggota(variables.timId),
      });
      queryClient.invalidateQueries({ queryKey: timKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: timKeys.detail(variables.timId),
      });
    },
  });
}

/** Hook React Query: useRemoveAnggotaTim. */
export function useRemoveAnggotaTim() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ timId, anggotaId }: { timId: string; anggotaId: string }) =>
      apiDelete(`/tim/${timId}/anggota/${anggotaId}`),
    onSuccess: (_, variables) => {
      // Invalidate and refetch anggota list
      queryClient.invalidateQueries({
        queryKey: timKeys.anggota(variables.timId),
      });
      // Invalidate all tim lists and details
      queryClient.invalidateQueries({ queryKey: timKeys.lists() });
      queryClient.invalidateQueries({ queryKey: timKeys.details() });
      queryClient.invalidateQueries({
        queryKey: timKeys.detail(variables.timId),
      });
    },
  });
}
