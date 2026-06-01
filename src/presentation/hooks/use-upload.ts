/**
 * Modul: Hook: use-upload.ts
 * Tanggung jawab: Data fetching/mutasi TanStack Query untuk upload.
 */

import { useMutation } from "@tanstack/react-query";
import type { UploadedFileInfo } from "@/presentation/components/shared/file-dropzone";

/** Hook React Query: useUploadFile. */
export function useUploadFile() {
  return useMutation({
    mutationFn: async (file: File): Promise<UploadedFileInfo> => {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/v1/upload", {
        method: "POST",
        body: formData,
      });

      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error || "Upload gagal");
      }

      return {
        filePath: json.filePath,
        fileName: json.fileName,
        mimeType: json.mimeType,
        sizeBytes: json.sizeBytes,
      };
    },
  });
}
