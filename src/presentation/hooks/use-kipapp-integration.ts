'use client';

/**
 * Modul: React Query hooks & klien HTTP untuk integrasi KIPAPP.
 * Tanggung jawab: Membaca riwayat batch impor, memicu reprocess raw payload,
 * dan mengirim payload impor (baik dari ekstensi maupun unggah JSON manual).
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiGet } from '@/shared/lib/api-client';
import type { KipappImportScope } from '@/shared/kipapp-bridge/protocol';

export interface KipappImportCounters {
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
}

export interface KipappEntryErrorDetail {
  entryIndex: number;
  externalId?: string;
  code: string;
  message: string;
}

export type KipappImportStatus = 'OK' | 'PARTIAL' | 'ERROR';

export interface KipappImportResultDto {
  batchId: string;
  rawPayloadId: string;
  status: KipappImportStatus;
  counters: KipappImportCounters;
  errorMessage?: string;
  errorDetails: KipappEntryErrorDetail[];
  reused: boolean;
  warnings: string[];
}

export interface KipappRawPayloadSummary {
  id: string;
  processStatus: string | null;
  processedAt: string | null;
  errorMessage: string | null;
  externalKey: string | null;
}

export interface KipappBatchItem {
  id: string;
  source: string;
  scope: string;
  startedAt: string;
  finishedAt: string | null;
  status: string;
  rawCount: number;
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  errorMessage: string | null;
  errorDetails: KipappEntryErrorDetail[] | null;
  createdById: string | null;
  createdAt: string;
  _count?: { payloads: number };
  payloads?: KipappRawPayloadSummary[];
}

export interface KipappBatchFilters {
  scope?: string;
  status?: string;
  limit?: number;
}

export interface PostKipappImportInput {
  scope: KipappImportScope;
  source: string;
  payload: unknown[];
  externalKey?: string;
  timId?: string;
}

export const kipappIntegrationKeys = {
  all: ['kipapp'] as const,
  batches: () => [...kipappIntegrationKeys.all, 'batches'] as const,
  batchList: (filters: KipappBatchFilters = {}) =>
    [...kipappIntegrationKeys.batches(), filters] as const,
};

/** Kirim payload impor KIPAPP ke endpoint backend Kinara. */
export async function postKipappImport(
  input: PostKipappImportInput,
): Promise<KipappImportResultDto> {
  const response = await fetch('/api/v1/integrations/kipapp/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new ApiError(
      `Server mengembalikan HTTP ${response.status}: ${response.statusText}`,
      response.status,
    );
  }

  const json = (await response.json()) as {
    success?: boolean;
    data?: KipappImportResultDto;
    error?: string;
    details?: unknown;
  };

  if (!response.ok) {
    throw new ApiError(
      json.error || `Gagal mengimpor scope ${input.scope} (HTTP ${response.status}).`,
      response.status,
      json.details,
    );
  }

  if (!json.data) {
    throw new ApiError('Respons impor KIPAPP tidak memuat hasil batch.', response.status);
  }

  return json.data;
}

/** Memproses ulang satu raw payload KIPAPP berdasarkan ID. */
export async function reprocessKipappRawPayload(
  rawPayloadId: string,
): Promise<KipappImportResultDto> {
  const response = await fetch(
    `/api/v1/integrations/kipapp/raw-payloads/${encodeURIComponent(rawPayloadId)}/reprocess`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
  );

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new ApiError(
      `Server mengembalikan HTTP ${response.status}: ${response.statusText}`,
      response.status,
    );
  }

  const json = (await response.json()) as {
    success?: boolean;
    data?: KipappImportResultDto;
    error?: string;
    details?: unknown;
  };

  // Route reprocess mengembalikan HTTP 400 dengan `data` ketika hasil pipeline ERROR.
  if (json.data) {
    return json.data;
  }

  throw new ApiError(
    json.error || `Gagal memproses ulang payload KIPAPP (HTTP ${response.status}).`,
    response.status,
    json.details,
  );
}

/** Hook daftar riwayat batch impor KIPAPP. */
export function useKipappBatches(filters: KipappBatchFilters = {}, enabled = true) {
  return useQuery({
    queryKey: kipappIntegrationKeys.batchList(filters),
    enabled,
    queryFn: () => {
      const params: Record<string, string | undefined> = {};
      if (filters.scope && filters.scope !== 'ALL') params.scope = filters.scope;
      if (filters.status && filters.status !== 'ALL') params.status = filters.status;
      if (filters.limit) params.limit = String(filters.limit);
      return apiGet<KipappBatchItem[]>('/integrations/kipapp/batches', params);
    },
  });
}

/** Hook mutasi reprocess raw payload KIPAPP. */
export function useReprocessKipappPayload() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (rawPayloadId: string) => reprocessKipappRawPayload(rawPayloadId),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: kipappIntegrationKeys.batches() });
    },
  });
}

/** Hook mutasi unggah JSON manual KIPAPP (tanpa ekstensi). */
export function useManualKipappImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { scope: KipappImportScope; payload: unknown[]; externalKey?: string }) =>
      postKipappImport({
        scope: input.scope,
        source: 'manual',
        payload: input.payload,
        externalKey: input.externalKey,
      }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: kipappIntegrationKeys.batches() });
    },
  });
}
