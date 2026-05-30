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

export function useReleaseSiklus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (siklusId: string) =>
      apiPost<SiklusPenugasanDTO>(`/siklus-penugasan/${siklusId}/release`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['siklus-penugasan'] }),
  });
}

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

export function useCloseSiklus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ siklusId, catatanPenutupan }: { siklusId: string; catatanPenutupan?: string }) =>
      apiPost(`/siklus-penugasan/${siklusId}/close`, { catatanPenutupan }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['siklus-penugasan'] }),
  });
}
