'use client';

/**
 * Modul: Kartu Riwayat Batch Impor KIPAPP.
 * Tanggung jawab: Menampilkan daftar riwayat batch dari `GET /api/v1/integrations/kipapp/batches`
 * beserta waktu, scope, status, ringkasan jumlah, rincian galat, dan aksi "Proses Ulang"
 * (`POST /api/v1/integrations/kipapp/raw-payloads/[id]/reprocess`).
 */

import { useState } from 'react';
import { History, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/presentation/components/registry-ui/card';
import { Badge } from '@/presentation/components/registry-ui/badge';
import { Button } from '@/presentation/components/registry-ui/button';
import { ListTable } from '@/presentation/components/shared/list-table';
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/presentation/components/registry-ui/table';
import {
  useKipappBatches,
  useReprocessKipappPayload,
  type KipappBatchItem,
  type KipappEntryErrorDetail,
} from '@/presentation/hooks/use-kipapp-integration';
import {
  KipappUnregisteredPegawai,
  splitKipappErrorDetails,
} from '@/presentation/components/kipapp/kipapp-unregistered-pegawai';

const BATCH_STATUS_BADGE: Record<string, string> = {
  OK: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  PARTIAL:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  ERROR:
    'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800',
  RUNNING:
    'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
};

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function normalizeErrorDetails(raw: unknown): KipappEntryErrorDetail[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is KipappEntryErrorDetail =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as { message?: unknown }).message === 'string',
  );
}

/** Tabel riwayat batch impor KIPAPP dan tombol Proses Ulang raw payload. */
export function KipappBatchHistoryCard() {
  const [scopeFilter, setScopeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [reprocessingId, setReprocessingId] = useState<string | null>(null);

  const batchesQuery = useKipappBatches({
    scope: scopeFilter,
    status: statusFilter,
    limit: 20,
  });
  const reprocessMutation = useReprocessKipappPayload();

  const batches: KipappBatchItem[] = batchesQuery.data?.data ?? [];

  const handleReprocess = async (rawPayloadId: string) => {
    setReprocessingId(rawPayloadId);
    try {
      const result = await reprocessMutation.mutateAsync(rawPayloadId);
      if (result.status === 'OK') {
        toast.success('Raw payload berhasil diproses ulang.');
      } else if (result.status === 'PARTIAL') {
        toast.warning('Proses ulang selesai parsial; periksa rincian galat.');
      } else {
        toast.error(result.errorMessage ?? 'Proses ulang gagal.');
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal memproses ulang raw payload KIPAPP.',
      );
    } finally {
      setReprocessingId(null);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-content-secondary" aria-hidden />
            <CardTitle className="text-base">Riwayat Batch Impor KIPAPP</CardTitle>
          </div>
          <CardDescription>
            Pantau hasil setiap batch impor, rincian galat per entri, dan jalankan pemrosesan ulang pada raw payload.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter Scope Batch"
            value={scopeFilter}
            onChange={(event) => setScopeFilter(event.target.value)}
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
          >
            <option value="ALL">Semua Scope</option>
            <option value="tim_matriks">tim_matriks</option>
            <option value="proyek">proyek</option>
            <option value="rk_proyek">rk_proyek</option>
          </select>

          <select
            aria-label="Filter Status Batch"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
          >
            <option value="ALL">Semua Status</option>
            <option value="OK">OK</option>
            <option value="PARTIAL">PARTIAL</option>
            <option value="ERROR">ERROR</option>
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void batchesQuery.refetch()}
            disabled={batchesQuery.isFetching}
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${batchesQuery.isFetching ? 'animate-spin' : ''}`}
              aria-hidden
            />
            Segarkan
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {batchesQuery.isLoading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-content-secondary">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            <span>Memuat riwayat batch...</span>
          </div>
        ) : batchesQuery.isError ? (
          <p className="py-4 text-sm text-red-700 dark:text-red-300" role="alert">
            Gagal memuat riwayat batch impor KIPAPP.
          </p>
        ) : batches.length === 0 ? (
          <p className="py-6 text-center text-sm text-content-secondary">
            Belum ada riwayat batch impor KIPAPP.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <ListTable>
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Scope</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Ringkasan</TableHead>
                  <TableHead>Rincian Galat</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.map((batch) => {
                  const latestPayload = batch.payloads?.[0];
                  const { unregistered, others: details } = splitKipappErrorDetails(
                    normalizeErrorDetails(batch.errorDetails),
                  );
                  const isRowReprocessing =
                    latestPayload !== undefined && reprocessingId === latestPayload.id;

                  return (
                    <TableRow key={batch.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        <div>{formatDateTime(batch.startedAt)}</div>
                        <div className="text-content-secondary">{batch.source}</div>
                      </TableCell>
                      <TableCell data-label="Scope" className="font-mono text-xs">{batch.scope}</TableCell>
                      <TableCell data-label="Status">
                        <Badge
                          variant="outline"
                          className={
                            BATCH_STATUS_BADGE[batch.status] ??
                            'bg-muted text-content-secondary border-border-default'
                          }
                        >
                          {batch.status}
                        </Badge>
                      </TableCell>
                      <TableCell data-label="Ringkasan" className="whitespace-nowrap text-xs">
                        +{batch.inserted} / ~{batch.updated} / ={batch.skipped} / !{batch.failed}
                      </TableCell>
                      <TableCell data-label="Rincian Galat" className="min-w-48 break-words text-xs">
                        {batch.errorMessage && (
                          <p className="font-medium text-red-700 dark:text-red-300">
                            {batch.errorMessage}
                          </p>
                        )}
                        <KipappUnregisteredPegawai messages={unregistered} limit={3} />
                        {details.length > 0 ? (
                          <ul className="space-y-0.5 text-content-secondary">
                            {details.slice(0, 3).map((detail, idx) => (
                              <li key={idx}>
                                <span className="font-mono">
                                  #{detail.entryIndex + 1}
                                  {detail.externalId ? ` (${detail.externalId})` : ''}
                                </span>
                                : {detail.message}
                              </li>
                            ))}
                            {details.length > 3 && (
                              <li>+{details.length - 3} galat lainnya</li>
                            )}
                          </ul>
                        ) : !batch.errorMessage && unregistered.length === 0 ? (
                          <span className="text-content-secondary">-</span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right">
                        {latestPayload ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleReprocess(latestPayload.id)}
                            disabled={reprocessingId !== null}
                          >
                            {isRowReprocessing ? (
                              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />
                            ) : (
                              <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                            )}
                            Proses Ulang
                          </Button>
                        ) : (
                          <span className="text-xs text-content-secondary">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </ListTable>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
