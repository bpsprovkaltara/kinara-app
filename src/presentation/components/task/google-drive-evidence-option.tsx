"use client";

/**
 * Status Google Drive pegawai di drawer pelaksanaan dan panel bukti dukung `/m`: ajakan menghubungkan, atau akun yang dipakai.
 * Tidak tampil sama sekali bila integrasi Google Drive belum diaktifkan server.
 */

import { CloudUpload, Loader2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  googleDriveConnectUrl,
  useDisconnectGoogleDrive,
  type GoogleDriveStatusResponse,
} from "@/presentation/hooks/use-google-drive";

function currentPath(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete("drive");
  return `${url.pathname}${url.search}`;
}

export function GoogleDriveEvidenceOption({
  status,
  returnTo,
}: {
  status: GoogleDriveStatusResponse | undefined;
  /** Tujuan setelah menghubungkan; default halaman yang sedang terbuka. */
  returnTo?: string;
}) {
  const disconnect = useDisconnectGoogleDrive();
  if (!status?.enabled) return null;
  const connection = status.connection;

  const connectLink = (label: string) => (
    <a
      className="text-xs font-medium text-primary underline-offset-2 hover:underline"
      href={googleDriveConnectUrl(returnTo ?? "/task")}
      onClick={(e) => {
        e.preventDefault();
        window.location.assign(googleDriveConnectUrl(returnTo ?? currentPath()));
      }}
    >
      {label}
    </a>
  );

  if (!connection?.connected && connection?.status !== "ERROR") {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2" data-testid="gdrive-option">
        <p className="text-xs text-muted-foreground">Hubungkan Google Drive dulu untuk mengunggah berkas.</p>
        {connectLink("Hubungkan Google Drive")}
      </div>
    );
  }

  if (!connection.connected) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning-bg px-3 py-2" data-testid="gdrive-option">
        <p className="text-xs text-content-accent">Izin Google Drive kedaluwarsa. Sambungkan ulang untuk mengunggah berkas.</p>
        {connectLink("Sambungkan ulang")}
      </div>
    );
  }

  return (
    <div className="space-y-1 rounded-lg border border-border px-3 py-2" data-testid="gdrive-option">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1 text-sm">
          <CloudUpload className="h-4 w-4" aria-hidden />
          Berkas disimpan ke Google Drive Anda
        </p>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disconnect.isPending}
          onClick={() => disconnect.mutate()}
        >
          {disconnect.isPending && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
          Putuskan
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Terhubung sebagai {connection.googleEmail ?? "akun Google"}. Berkas dibagikan lihat saja: siapa pun yang
        memegang tautannya dapat membuka, jadi jangan unggah data pribadi responden atau pegawai lain.
      </p>
    </div>
  );
}
