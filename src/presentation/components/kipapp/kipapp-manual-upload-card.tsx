'use client';

/**
 * Modul: Panel Lanjutan Unggah JSON Manual KIPAPP.
 * Tanggung jawab: Jalur cadangan bagi KEPALA/Bagian Umum untuk mengunggah berkas JSON
 * per scope langsung ke `POST /api/v1/integrations/kipapp/import` tanpa memerlukan
 * ekstensi aktif (tetap bekerja pada peramban non-Chromium).
 */

import { useState, type ChangeEvent } from 'react';
import { FileJson, Loader2, Upload } from 'lucide-react';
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
import { Label } from '@/presentation/components/registry-ui/label';
import {
  useManualKipappImport,
  type KipappImportResultDto,
} from '@/presentation/hooks/use-kipapp-integration';
import {
  KIPAPP_IMPORT_SCOPES,
  type KipappImportScope,
} from '@/shared/kipapp-bridge/protocol';
import { KIPAPP_SCOPE_LABELS } from '@/presentation/hooks/use-kipapp-import-orchestrator';
import {
  KipappUnregisteredPegawai,
  splitKipappErrorDetails,
} from '@/presentation/components/kipapp/kipapp-unregistered-pegawai';

function extractPayloadArray(parsed: unknown): unknown[] | null {
  if (Array.isArray(parsed)) return parsed;
  if (typeof parsed === 'object' && parsed !== null) {
    const record = parsed as Record<string, unknown>;
    if (Array.isArray(record.data)) return record.data;
    if (Array.isArray(record.payload)) return record.payload;
  }
  return null;
}

/** Panel unggah JSON manual per scope (independen dari status ekstensi). */
export function KipappManualUploadCard() {
  const [scope, setScope] = useState<KipappImportScope>('tim_matriks');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<KipappImportResultDto | null>(null);

  const manualImport = useManualKipappImport();

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setParseError(null);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setParseError('Pilih berkas JSON KIPAPP terlebih dahulu.');
      return;
    }

    setParseError(null);
    let parsed: unknown;
    try {
      const text = await selectedFile.text();
      parsed = JSON.parse(text);
    } catch {
      setParseError('Berkas tidak berisi JSON yang valid.');
      return;
    }

    const entries = extractPayloadArray(parsed);
    if (!entries || entries.length === 0) {
      setParseError('Berkas JSON harus berupa array entri yang tidak kosong.');
      return;
    }

    try {
      const result = await manualImport.mutateAsync({
        scope,
        payload: entries,
      });
      setLastResult(result);
      if (result.status === 'OK') {
        toast.success(`Impor manual ${scope} selesai.`);
      } else if (result.status === 'PARTIAL') {
        toast.warning(`Impor manual ${scope} selesai parsial.`);
      } else {
        toast.error(result.errorMessage ?? `Impor manual ${scope} gagal.`);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal mengunggah payload JSON manual.';
      setParseError(message);
      toast.error(message);
    }
  };

  const lastDetails = splitKipappErrorDetails(lastResult?.errorDetails ?? []);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <FileJson className="h-5 w-5 text-content-secondary" aria-hidden />
          <CardTitle className="text-base">Unggah JSON Manual</CardTitle>
        </div>
        <CardDescription>
          Jalur lanjutan untuk mengimpor satu scope secara langsung dari berkas JSON KIPAPP. Tidak memerlukan ekstensi aktif dan tetap berfungsi di semua peramban.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="kipapp-manual-scope">Scope Impor Manual</Label>
            <select
              id="kipapp-manual-scope"
              aria-label="Scope Impor Manual"
              value={scope}
              onChange={(event) => setScope(event.target.value as KipappImportScope)}
              disabled={manualImport.isPending}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {KIPAPP_IMPORT_SCOPES.map((item) => (
                <option key={item} value={item}>
                  {KIPAPP_SCOPE_LABELS[item]} ({item})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="kipapp-manual-file">Berkas JSON KIPAPP</Label>
            <input
              id="kipapp-manual-file"
              aria-label="Berkas JSON KIPAPP"
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              disabled={manualImport.isPending}
              className="block h-9 w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground file:mr-3 file:border-0 file:bg-transparent file:text-xs file:font-medium"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleUpload()}
            disabled={!selectedFile || manualImport.isPending}
          >
            {manualImport.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Upload className="mr-2 h-4 w-4" aria-hidden />
            )}
            Unggah &amp; Impor JSON
          </Button>
          {selectedFile && (
            <span className="text-xs text-content-secondary">{selectedFile.name}</span>
          )}
        </div>

        {parseError && (
          <p className="text-sm text-red-700 dark:text-red-300" role="alert">
            {parseError}
          </p>
        )}

        {lastResult && (
          <div className="space-y-2 rounded-lg border border-border-default bg-muted/30 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-foreground">Hasil unggah terakhir</span>
              <Badge variant="outline">{lastResult.status}</Badge>
            </div>
            <p className="text-content-secondary">
              +{lastResult.counters.inserted} baru · {lastResult.counters.updated} diperbarui ·{' '}
              {lastResult.counters.skipped} dilewati · {lastResult.counters.failed} gagal
            </p>
            {lastResult.errorMessage && (
              <p className="text-red-700 dark:text-red-300">{lastResult.errorMessage}</p>
            )}
            <KipappUnregisteredPegawai messages={lastDetails.unregistered} />
            {lastDetails.others.length > 0 && (
              <ul className="space-y-0.5 text-amber-800 dark:text-amber-200">
                {lastDetails.others.map((detail, idx) => (
                  <li key={idx}>
                    #{detail.entryIndex + 1} [{detail.code}]: {detail.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
