"use client";


/**
 * Modul: Komponen: file-dropzone.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useCallback, useRef, useState } from "react";
import { FileUp, Loader2, Upload, X } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import {
  UPLOAD_ACCEPT,
  UPLOAD_HINT,
  validateUploadFile,
} from "@/shared/constants/upload.constants";
import { Button } from "@/presentation/components/registry-ui/button";

export interface UploadedFileInfo {
  filePath: string;
  fileName: string;
  mimeType?: string;
  sizeBytes?: number;
}

interface FileDropzoneProps {
  value?: UploadedFileInfo | null;
  onUpload: (file: File) => Promise<UploadedFileInfo>;
  onClear?: () => void;
  disabled?: boolean;
  accept?: string;
  hint?: string;
  className?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Komponen: FileDropzone. */
export function FileDropzone({
  value,
  onUpload,
  onClear,
  disabled = false,
  accept = UPLOAD_ACCEPT,
  hint = UPLOAD_HINT,
  className,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = useCallback(
    async (file: File) => {
      const validationError = validateUploadFile(file);
      if (validationError) {
        setError(validationError);
        return;
      }

      setError(null);
      setUploading(true);
      try {
        await onUpload(file);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload gagal");
      } finally {
        setUploading(false);
      }
    },
    [onUpload],
  );

  function onDragOver(e: React.DragEvent) {
    e.preventDefault();
    if (!disabled && !uploading) setIsDragging(true);
  }

  function onDragLeave(e: React.DragEvent) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragging(false);
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    if (disabled || uploading) return;
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
    e.target.value = "";
  }

  if (value) {
    return (
      <div
        className={cn(
          "flex w-full min-w-0 max-w-full items-center gap-3 overflow-hidden rounded-xl border border-border bg-muted px-4 py-3",
          className,
        )}
      >
        <FileUp className="h-5 w-5 shrink-0 text-content-secondary" />
        <div className="min-w-0 flex-1 overflow-hidden">
          <p
            className="truncate text-sm font-medium text-content-primary"
            title={value.fileName}
          >
            {value.fileName}
          </p>
          {value.sizeBytes != null && (
            <p className="text-xs text-content-secondary">{formatBytes(value.sizeBytes)}</p>
          )}
        </div>
        {onClear && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={onClear}
            disabled={disabled || uploading}
            aria-label="Hapus file"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      <div
        role="button"
        tabIndex={disabled || uploading ? -1 : 0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => !disabled && !uploading && inputRef.current?.click()}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
          isDragging
            ? "border-primary bg-primary/10"
            : "border-border bg-muted/50 hover:border-border-strong hover:bg-muted",
          (disabled || uploading) && "cursor-not-allowed opacity-60",
        )}
      >
        {uploading ? (
          <Loader2 className="h-8 w-8 animate-spin text-content-secondary" />
        ) : (
          <Upload className="h-8 w-8 text-content-secondary" />
        )}
        <div>
          <p className="text-sm font-medium text-content-primary">
            {uploading ? "Mengunggah..." : "Seret file ke sini atau klik untuk pilih"}
          </p>
          <p className="mt-1 text-xs text-content-secondary">{hint}</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept={accept}
          disabled={disabled || uploading}
          onChange={onInputChange}
        />
      </div>
      {error && <p className="text-xs text-feedback-danger">{error}</p>}
    </div>
  );
}
