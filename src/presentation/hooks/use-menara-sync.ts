/** Modul: query status dan mutasi incremental Menara untuk UI admin pegawai. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost } from '@/shared/lib/api-client';

export type MenaraSyncStatus = { status: string; cursor: string | null; isStale: boolean; readOnly: boolean; lastSuccessAt: string | null; summary: Record<string, unknown> | null; conflicts: Array<{ menaraPegawaiId: string; nip: string; code: string }> };

export function useMenaraSyncStatus(enabled: boolean) {
  return useQuery({ queryKey: ['integrations', 'menara', 'sync'], queryFn: () => apiGet<MenaraSyncStatus>('/integrations/menara/sync'), enabled });
}

export function useRunMenaraIncremental() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost<Record<string, unknown>>('/integrations/menara/sync', { mode: 'incremental' }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['integrations', 'menara', 'sync'] }),
  });
}
