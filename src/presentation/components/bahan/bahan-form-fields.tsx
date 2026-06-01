"use client";

/**
 * Form fields bersama untuk dialog tambah/edit Bahan.
 * State form dipegang parent (page) agar komponen ini tidak remount saat ketik.
 */

import {
  FileDropzone,
  type UploadedFileInfo,
} from "@/presentation/components/shared/file-dropzone";
import { CreatableTagsSelect } from "@/presentation/components/shared/creatable-tags-select";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { UPLOAD_ACCEPT } from "@/shared/constants/upload.constants";

export type BahanFormState = {
  judul: string;
  deskripsi: string;
  url: string;
  tags: string[];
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
  return (
    <div className="min-w-0 w-full space-y-3 overflow-hidden py-2">
      <div className="min-w-0">
        <Label>Judul *</Label>
        <Input
          className="mt-1 min-w-0 max-w-full rounded-xl border-warm-200"
          value={form.judul}
          onChange={(e) => onFormChange((f) => ({ ...f, judul: e.target.value }))}
        />
      </div>
      <div className="min-w-0">
        <Label>Tags</Label>
        <CreatableTagsSelect
          className="mt-1"
          unitKerjaId={unitKerjaId}
          value={form.tags}
          onChange={(tags) => onFormChange((f) => ({ ...f, tags }))}
          disabled={fileUploadDisabled}
        />
      </div>
      <div className="min-w-0">
        <Label>File</Label>
        <FileDropzone
          className="mt-1"
          value={uploadedFile}
          onUpload={onFileUpload}
          onClear={() => onUploadedFileChange(null)}
          disabled={fileUploadDisabled}
          accept={UPLOAD_ACCEPT}
        />
      </div>
      <div className="min-w-0">
        <Label>URL (opsional)</Label>
        <Input
          className="mt-1 min-w-0 max-w-full rounded-xl border-warm-200"
          value={form.url}
          onChange={(e) => onFormChange((f) => ({ ...f, url: e.target.value }))}
          placeholder="https://..."
        />
      </div>
      <div className="min-w-0">
        <Label>Deskripsi</Label>
        <textarea
          rows={2}
          className="mt-1 w-full min-w-0 max-w-full resize-none rounded-xl border border-warm-200 px-4 py-2.5 text-sm outline-none"
          value={form.deskripsi}
          onChange={(e) => onFormChange((f) => ({ ...f, deskripsi: e.target.value }))}
        />
      </div>
    </div>
  );
}
