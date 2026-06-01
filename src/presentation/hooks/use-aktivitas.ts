/**
 * Modul: Hook: use-aktivitas.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk aktivitas.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/shared/lib/api-client";

interface Aktivitas {
  id: string;
  rkAnggotaId: string;
  code: string;
  name: string;
  description?: string;
  status: string;
  origin?: string;
  approvalStatus?: string | null;
  siklusId?: string | null;
  kategoriPekerjaanId?: string | null;
  tipePeriode?: string;
  jenisAktivitas?: string | null;
  jumlahTarget?: number | null;
  satuanTarget?: string | null;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

interface AktivitasFilters {
  rkAnggotaId?: string;
  kegiatanId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

const keys = {
  all: ["aktivitas"] as const,
  lists: () => [...keys.all, "list"] as const,
  list: (filters: AktivitasFilters) => [...keys.lists(), filters] as const,
  details: () => [...keys.all, "detail"] as const,
  detail: (id: string) => [...keys.details(), id] as const,
};

/** Hook React Query: useAktivitasList. */
export function useAktivitasList(filters: AktivitasFilters = {}) {
  return useQuery({
    queryKey: keys.list(filters),
    queryFn: () =>
      apiGet<Aktivitas[]>("/aktivitas", filters as Record<string, any>),
  });
}

/** Hook React Query: useAktivitas. */
export function useAktivitas(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiGet<Aktivitas>(`/aktivitas/${id}`),
    enabled: !!id,
  });
}

/** Hook React Query: useCreateAktivitas. */
export function useCreateAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Aktivitas>) =>
      apiPost<Aktivitas>("/aktivitas", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

/** Hook React Query: useUpdateAktivitas. */
export function useUpdateAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<Aktivitas> & { id: string }) =>
      apiPatch<Aktivitas>(`/aktivitas/${id}`, data),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.detail(v.id) });
    },
  });
}

/** Hook React Query: useDeleteAktivitas. */
export function useDeleteAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/aktivitas/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

/** Hook React Query: useProposeAktivitas. */
export function useProposeAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiPost<Aktivitas>('/aktivitas/propose', data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: useSubmitAktivitasReview. */
export function useSubmitAktivitasReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiPost(`/aktivitas/${id}/submit-review`, {}),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.detail(id) });
    },
  });
}

/** Hook React Query: useAktivitasLampiran. */
export function useAktivitasLampiran(aktivitasId: string) {
  return useQuery({
    queryKey: ['aktivitas-lampiran', aktivitasId],
    queryFn: () =>
      apiGet<unknown[]>(`/aktivitas/${aktivitasId}/lampiran`),
    enabled: !!aktivitasId,
  });
}

/** Hook React Query: useApproveAktivitasProposal. */
export function useApproveAktivitasProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, siklusId }: { id: string; siklusId?: string }) =>
      apiPost<Aktivitas>(`/aktivitas/${id}/approve-proposal`, { siklusId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: useRejectAktivitasProposal. */
export function useRejectAktivitasProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, rejectionReason }: { id: string; rejectionReason: string }) =>
      apiPost(`/aktivitas/${id}/reject-proposal`, { rejectionReason }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: useVerifyAktivitas. */
export function useVerifyAktivitas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiPost<Aktivitas>(`/aktivitas/${id}/verify`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.lists() }),
  });
}

/** Hook React Query: useCreateAktivitasLampiran. */
export function useCreateAktivitasLampiran(aktivitasId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      jenisBukti: string;
      fileUrl?: string;
      linkUrl?: string;
      keterangan?: string;
    }) => apiPost(`/aktivitas/${aktivitasId}/lampiran`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['aktivitas-lampiran', aktivitasId] });
      queryClient.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

/** Hook React Query: useApproveAktivitasLampiran. */
export function useApproveAktivitasLampiran(aktivitasId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (lampiranId: string) =>
      apiPost(`/aktivitas/${aktivitasId}/lampiran/${lampiranId}/approve`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['aktivitas-lampiran', aktivitasId] });
    },
  });
}
