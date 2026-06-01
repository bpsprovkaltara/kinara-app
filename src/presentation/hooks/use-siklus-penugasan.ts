/**
 * Modul: Hook: use-siklus-penugasan.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk siklus penugasan.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost } from '@/shared/lib/api-client';

export interface SiklusPenugasanDTO {
  id: string;
  timId: string;
  jenis: string;
  startDate: string;
  endDate: string;
  status: string;
  releaseDeadline?: string | null;
  releasedAt?: string | null;
}

/** Hook React Query: useSiklusPenugasan. */
export function useSiklusPenugasan(timId?: string, jenis?: string) {
  return useQuery({
    queryKey: ['siklus-penugasan', timId, jenis],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (timId) params.set('timId', timId);
      if (jenis) params.set('jenis', jenis);
      const res = await apiGet<SiklusPenugasanDTO[]>(
        `/siklus-penugasan?${params}`,
      );
      return { data: res.data ?? [], total: res.total ?? 0 };
    },
    enabled: !!timId,
  });
}

/** Hook React Query: useReleaseSiklus. */
export function useReleaseSiklus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (siklusId: string) =>
      apiPost<SiklusPenugasanDTO>(`/siklus-penugasan/${siklusId}/release`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['siklus-penugasan'] }),
  });
}

/** Hook React Query: useCreateSiklus. */
export function useCreateSiklus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      timId: string;
      periodeKinerjaId?: string | null;
      jenis: 'MINGGUAN' | 'BULANAN';
      startDate: string;
      endDate: string;
      releaseDeadline?: string | null;
    }) => apiPost<SiklusPenugasanDTO>('/siklus-penugasan', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['siklus-penugasan'] }),
  });
}

/** Hook React Query: useCloseSiklus. */
export function useCloseSiklus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ siklusId, catatanPenutupan }: { siklusId: string; catatanPenutupan?: string }) =>
      apiPost(`/siklus-penugasan/${siklusId}/close`, { catatanPenutupan }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['siklus-penugasan'] }),
  });
}
