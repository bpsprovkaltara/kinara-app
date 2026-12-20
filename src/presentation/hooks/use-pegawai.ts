/**
 * Modul: Hook: use-pegawai.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk pegawai.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

// Types
export interface PegawaiData {
  id: string;
  userId: string;
  unitKerjaId: string;
  role: string;
  nip: string;
  nipBps?: string;
  namaLengkap: string;
  email: string;
  nomorHp?: string;
  jabatan: string;
  jenisJabatan: string;
  golongan: string;
  eselon?: string;
  atasanId?: string;
  tanggalMasuk: string;
  status: string;
  foto?: string;
  createdAt: string;
  updatedAt: string;
  menaraPegawaiId?: string;
  unitKerja?: { id: string; name: string; code: string };
  user?: { id: string; email: string; name: string; isActive?: boolean };
  atasan?: { id: string; namaLengkap: string; jabatan: string };
}

interface PegawaiFilters {
  unitKerjaId?: string;
  status?: string;
  jenisJabatan?: string;
  search?: string;
  page?: string;
  limit?: string;
}

// Keys
const pegawaiKeys = {
  all: ["pegawai"] as const,
  lists: () => [...pegawaiKeys.all, "list"] as const,
  list: (filters: PegawaiFilters) => [...pegawaiKeys.lists(), filters] as const,
  details: () => [...pegawaiKeys.all, "detail"] as const,
  detail: (id: string) => [...pegawaiKeys.details(), id] as const,
};

// Query hooks
/** Hook React Query: usePegawaiList. */
export function usePegawaiList(filters: PegawaiFilters = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: pegawaiKeys.list(filters),
    enabled: options.enabled,
    queryFn: () =>
      apiGet<PegawaiData[]>(
        "/pegawai",
        filters as Record<string, string>,
      ),
  });
}

/** Hook React Query: usePegawai. */
export function usePegawai(id: string) {
  return useQuery({
    queryKey: pegawaiKeys.detail(id),
    queryFn: () => apiGet<PegawaiData>(`/pegawai/${id}`),
    enabled: !!id,
  });
}

// Mutation hooks
/** Hook React Query: useCreatePegawai. */
export function useCreatePegawai() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiPost<PegawaiData>("/pegawai", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: pegawaiKeys.lists() });
    },
  });
}

/** Hook React Query: useUpdatePegawai. */
export function useUpdatePegawai() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Record<string, unknown> & { id: string }) =>
      apiPatch<PegawaiData>(`/pegawai/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: pegawaiKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: pegawaiKeys.detail(variables.id),
      });
    },
  });
}

/** Hook React Query: useDeletePegawai. */
export function useDeletePegawai() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/pegawai/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: pegawaiKeys.lists() });
    },
  });
}

/** Hook React Query: useTogglePegawaiActive. */
export function useTogglePegawaiActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiPatch<PegawaiData>(`/pegawai/${id}/toggle-active`, { isActive }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: pegawaiKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: pegawaiKeys.detail(variables.id),
      });
    },
  });
}

/** Hook React Query: useResetPegawaiPassword. */
export function useResetPegawaiPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      apiPatch(`/pegawai/${id}/reset-password`, { newPassword }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: pegawaiKeys.detail(variables.id),
      });
    },
  });
}
