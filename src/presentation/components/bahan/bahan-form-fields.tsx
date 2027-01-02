"use client";

/**
 * Form fields bersama untuk dialog tambah/edit Bahan.
 * State form dipegang parent (page) agar komponen ini tidak remount saat ketik.
 *
 * Fitur Fase 1:
 *   - Toggle scope: PERSONAL ("Pribadi") / UNIT ("Unit Kerja").
 *   - Auto-fetch metadata URL: saat URL blur/paste, panggil endpoint fetch-metadata
 *     dan isi judul (jika kosong), faviconUrl, dan deskripsi (jika kosong).
 *   - Tombol "Ambil info" sebagai fallback manual.
 */

import { useRef } from "react";
import {
  FileDropzone,
  type UploadedFileInfo,
} from "@/presentation/components/shared/file-dropzone";
import { CreatableTagsSelect } from "@/presentation/components/shared/creatable-tags-select";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { Button } from "@/presentation/components/registry-ui/button";
import { UPLOAD_ACCEPT } from "@/shared/constants/upload.constants";
import { useFetchBahanMetadata } from "@/presentation/hooks/use-bahan";
import { Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/shared/utils/cn";

export type BahanFormState = {
  judul: string;
  deskripsi: string;
  url: string;
  tags: string[];
  scope: 'PERSONAL' | 'UNIT';
  faviconUrl: string;
};

interface BahanFormFieldsProps {
  unitKerjaId?: string;
  form: BahanFormState;
  onFormChange: (updater: (prev: BahanFormState) => BahanFormState) => void;
  uploadedFile: UploadedFileInfo | null;
  onUploadedFileChange: (file: UploadedFileInfo | null) => void;
  onFileUpload: (file: File) => Promise<UploadedFileInfo>;
  fileUploadDisabled?: boolean;
}

/** Komponen: BahanFormFields. */
export function BahanFormFields({
  unitKerjaId,
  form,
  onFormChange,
  uploadedFile,
  onUploadedFileChange,
  onFileUpload,
  fileUploadDisabled = false,
}: BahanFormFieldsProps) {
  const fetchMetadata = useFetchBahanMetadata();
  // Simpan URL terakhir yang sudah di-fetch agar tidak fetch berulang untuk URL sama
  const lastFetchedUrl = useRef<string>('');

  /** Ambil metadata dari URL dan isi field secara otomatis. */
  async function triggerMetadataFetch(url: string) {
    const trimmed = url.trim();
    if (!trimmed || trimmed === lastFetchedUrl.current) return;
    // Validasi sederhana sebelum kirim ke server
    try { new URL(trimmed); } catch { return; }
    lastFetchedUrl.current = trimmed;

    try {
      const res = await fetchMetadata.mutateAsync(trimmed);
      const meta = res?.data;
      if (!meta) return;
      onFormChange((f) => ({
        ...f,
        // Isi judul hanya jika masih kosong
        judul: f.judul.trim() ? f.judul : (meta.judul ?? f.judul),
        // Isi deskripsi hanya jika masih kosong
        deskripsi: f.deskripsi.trim() ? f.deskripsi : (meta.deskripsi ?? f.deskripsi),
        faviconUrl: meta.faviconUrl ?? f.faviconUrl,
      }));
    } catch {
      // Abaikan error fetch metadata — form tetap bisa disimpan tanpa metadata
    }
  }

  return (
    <div className="space-y-4 py-2">
      {/* Toggle scope: PERSONAL atau UNIT */}
      <div>
        <Label className="text-content-primary mb-1.5">Visibilitas</Label>
        <div className="flex gap-2 mt-1">
          <button
            type="button"
            onClick={() => onFormChange((f) => ({ ...f, scope: 'UNIT' }))}
            className={cn(
              "flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-colors",
              form.scope === 'UNIT'
                ? "border-primary bg-surface-sunken text-content-primary"
                : "border-border-subtle text-content-secondary hover:border-border-strong",
            )}
          >
            Unit Kerja
          </button>
          <button
            type="button"
            onClick={() => onFormChange((f) => ({ ...f, scope: 'PERSONAL' }))}
            className={cn(
              "flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-colors",
              form.scope === 'PERSONAL'
                ? "border-primary bg-surface-sunken text-content-primary"
                : "border-border-subtle text-content-secondary hover:border-border-strong",
            )}
          >
            Pribadi
          </button>
        </div>
        <p className="mt-1 text-xs text-content-secondary">
          {form.scope === 'UNIT'
            ? "Terlihat oleh semua anggota unit kerja."
            : "Hanya terlihat oleh Anda sendiri."}
        </p>
      </div>

      <div>
        <Label htmlFor="bahan-judul" className="text-content-primary mb-1.5">Judul *</Label>
        <Input
          id="bahan-judul"
          className="rounded-xl border-border-subtle"
          value={form.judul}
          onChange={(e) => onFormChange((f) => ({ ...f, judul: e.target.value }))}
        />
      </div>
      <div>
        <Label className="text-content-primary mb-1.5">Tag</Label>
        <CreatableTagsSelect
          unitKerjaId={unitKerjaId}
          value={form.tags}
          onChange={(tags) => onFormChange((f) => ({ ...f, tags }))}
          disabled={fileUploadDisabled}
        />
      </div>
      <div>
        <Label className="text-content-primary mb-1.5">File</Label>
        <FileDropzone
          value={uploadedFile}
          onUpload={onFileUpload}
          onClear={() => onUploadedFileChange(null)}
          disabled={fileUploadDisabled}
          accept={UPLOAD_ACCEPT}
        />
      </div>
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <Label htmlFor="bahan-url" className="text-content-primary">URL (opsional)</Label>
          {/* Tombol fallback "Ambil info" */}
          {form.url.trim() && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs text-content-secondary"
              onClick={() => {
                // Reset lastFetchedUrl agar fetch ulang dipaksakan
                lastFetchedUrl.current = '';
                triggerMetadataFetch(form.url);
              }}
              disabled={fetchMetadata.isPending}
            >
              {fetchMetadata.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <RefreshCw className="h-3 w-3 mr-1" />
              )}
              Ambil info
            </Button>
          )}
        </div>
        <Input
          id="bahan-url"
          className="rounded-xl border-border-subtle"
          value={form.url}
          onChange={(e) => onFormChange((f) => ({ ...f, url: e.target.value }))}
          onBlur={(e) => triggerMetadataFetch(e.target.value)}
          placeholder="https://..."
        />
        {/* Tampilkan favicon kecil sebagai preview jika ada */}
        {form.faviconUrl && (
          <div className="mt-1 flex items-center gap-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={form.faviconUrl}
              alt=""
              className="h-4 w-4 rounded-sm object-contain"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
            />
            <span className="text-xs text-content-secondary truncate max-w-[200px]">{form.faviconUrl}</span>
          </div>
        )}
      </div>
      <div>
        <Label htmlFor="bahan-deskripsi" className="text-content-primary mb-1.5">Deskripsi</Label>
        <textarea
          id="bahan-deskripsi"
          rows={2}
          className="w-full resize-none rounded-xl border border-border-subtle px-3 py-2 text-sm text-content-primary outline-none transition-colors placeholder:text-content-tertiary hover:border-border-default focus:border-ring focus:ring-1 focus:ring-ring"
          value={form.deskripsi}
          onChange={(e) => onFormChange((f) => ({ ...f, deskripsi: e.target.value }))}
        />
      </div>
    </div>
  );
}
