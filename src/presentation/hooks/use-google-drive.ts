/**
 * Modul: Hook: use-google-drive.ts
 * Tanggung jawab: Status koneksi Google Drive pegawai, pemutusan, dan notifikasi hasil OAuth.
 */

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, apiDelete, apiGet } from "@/shared/lib/api-client";

export interface GoogleDriveConnectionInfo {
  connected: boolean;
  status: "ACTIVE" | "ERROR" | null;
  googleEmail: string | null;
  connectedAt: string | null;
}

export interface GoogleDriveStatusResponse {
  enabled: boolean;
  connection: GoogleDriveConnectionInfo | null;
}

export const GOOGLE_DRIVE_STATUS_KEY = ["google-drive", "status"] as const;

/** Unggahan ke Drive gagal di server; berkas yang sudah terunggah masih bisa dicoba lagi. */
export function isDriveUploadFailure(e: unknown): boolean {
  return e instanceof ApiError && (e.details as { reason?: string } | undefined)?.reason === "GOOGLE_DRIVE_UPLOAD_FAILED";
}

/** Hook React Query: useGoogleDriveStatus. */
export function useGoogleDriveStatus(enabled = true) {
  return useQuery({
    queryKey: GOOGLE_DRIVE_STATUS_KEY,
    queryFn: async () => (await apiGet<GoogleDriveStatusResponse>("/google-drive")).data,
    enabled,
    staleTime: 60_000,
  });
}

/** Hook React Query: useDisconnectGoogleDrive. */
export function useDisconnectGoogleDrive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiDelete<void>("/google-drive"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GOOGLE_DRIVE_STATUS_KEY }),
  });
}

/** URL mulai koneksi; `returnTo` membawa pegawai kembali ke halaman yang sama. */
export function googleDriveConnectUrl(returnTo: string): string {
  return `/api/v1/google-drive/connect?returnTo=${encodeURIComponent(returnTo)}`;
}

const OUTCOME_MESSAGE: Record<string, { kind: "success" | "error" | "info"; text: string }> = {
  terhubung: { kind: "success", text: "Google Drive terhubung. Berkas bukti dukung akan disimpan ke Drive Anda." },
  dibatalkan: { kind: "info", text: "Koneksi Google Drive dibatalkan." },
  "izin-kurang": { kind: "error", text: "Izin Google Drive belum diberikan. Centang izin Drive saat menghubungkan." },
  "akun-dipakai": { kind: "error", text: "Akun Google Drive ini sudah dipakai pegawai lain. Pilih akun lain." },
  gagal: { kind: "error", text: "Google Drive gagal dihubungkan. Coba lagi." },
};

/** Membaca `?drive=<hasil>` sekali setelah kembali dari Google, menampilkan toast, lalu membersihkan URL. */
export function useGoogleDriveOutcomeToast() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const url = new URL(window.location.href);
    const outcome = url.searchParams.get("drive");
    if (!outcome) return;
    const message = OUTCOME_MESSAGE[outcome];
    if (message) toast[message.kind](message.text);
    url.searchParams.delete("drive");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    void queryClient.invalidateQueries({ queryKey: GOOGLE_DRIVE_STATUS_KEY });
  }, [queryClient]);
}
