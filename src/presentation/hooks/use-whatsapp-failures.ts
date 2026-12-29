'use client';

/**
 * Modul: Hook: use-whatsapp-failures.ts
 * Tanggung jawab: Membaca daftar WhatsApp yang gagal terkirim.
 */

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiGet } from '@/shared/lib/api-client';

export interface WhatsappFailureItem {
  id: string;
  event: string;
  status: string;
  reason: string | null;
  createdAt: string;
  pegawaiNama: string;
}

/** Hook React Query: useWhatsappFailures. */
export function useWhatsappFailures(page: number, enabled: boolean) {
  return useQuery({
    queryKey: ['whatsapp-failures', page],
    queryFn: () => apiGet<{ configured: boolean; items: WhatsappFailureItem[] }>(
      `/integrations/whatsapp/failures?page=${page}`,
    ),
    placeholderData: keepPreviousData,
    enabled,
  });
}
