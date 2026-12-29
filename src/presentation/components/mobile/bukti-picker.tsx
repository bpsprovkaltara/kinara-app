"use client";

/**
 * Modul: Komponen: bukti-picker.tsx
 * Tanggung jawab: Tombol "Ambil foto" dan "Pilih berkas" di aplikasi mobile.
 * Menyiapkan berkas (perkecil foto, buang metadata, cek jenis dan ukuran) lalu
 * menyerahkannya ke pemanggil. Bila Google Drive wajib dan belum terhubung,
 * yang tampil hanya ajakan menghubungkan.
 */

import { useRef, useState } from "react";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Camera, FileUp, Loader2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { GoogleDriveEvidenceOption } from "@/presentation/components/task/google-drive-evidence-option";
import { useGoogleDriveStatus } from "@/presentation/hooks/use-google-drive";
import { UPLOAD_ACCEPT, UPLOAD_HINT, validateUploadFile } from "@/shared/constants/upload.constants";
import { siapkanBerkasBukti } from "@/shared/utils/siapkan-berkas-bukti";

/** Berkas yang sudah siap diunggah beserta judul buktinya. */
export interface BuktiBaru {
  file: File;
  judul: string;
}

function buktiDariKamera(file: File): BuktiBaru {
  const sekarang = new Date();
  return {
    file: new File([file], `foto-${format(sekarang, "yyyy-MM-dd-HHmmss")}.jpg`, { type: file.type }),
    judul: `Foto ${format(sekarang, "d MMM yyyy HH.mm", { locale: localeId })}`,
  };
}

function buktiDariBerkas(file: File): BuktiBaru {
  return { file, judul: file.name.replace(/\.[^.]+$/, "").slice(0, 500) || file.name };
}

export function BuktiPicker({
  onPick,
  returnTo,
}: {
  onPick: (bukti: BuktiBaru) => void;
  /** Halaman tujuan setelah menghubungkan Google Drive; default halaman yang sedang terbuka. */
  returnTo?: string;
}) {
  const drive = useGoogleDriveStatus();
  const kameraRef = useRef<HTMLInputElement>(null);
  const berkasRef = useRef<HTMLInputElement>(null);
  const [memproses, setMemproses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function pilih(event: React.ChangeEvent<HTMLInputElement>, susun: (file: File) => BuktiBaru) {
    const asli = event.target.files?.[0];
    event.target.value = ""; // Berkas yang sama bisa dipilih lagi.
    if (!asli) return;
    setGalat(null);
    setMemproses(true);
    try {
      const bukti = susun(asli);
      const file = await siapkanBerkasBukti(bukti.file);
      const ditolak = validateUploadFile(file);
      if (ditolak) throw new Error(ditolak);
      onPick({ ...bukti, file });
    } catch (error) {
      setGalat(error instanceof Error ? error.message : "Berkas gagal diproses.");
    } finally {
      setMemproses(false);
    }
  }

  if (drive.isError) {
    return (
      <div role="alert" className="flex items-center justify-between gap-2 text-sm text-content-secondary">
        <span>Status Google Drive gagal dimuat.</span>
        <Button type="button" size="sm" variant="outline" onClick={() => drive.refetch()}>
          Coba lagi
        </Button>
      </div>
    );
  }

  const perluDrive = !!drive.data?.enabled && !drive.data.connection?.connected;
  const nonaktif = !drive.data || memproses;

  return (
    <div className="flex flex-col gap-2">
      {!perluDrive ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" size="lg" disabled={nonaktif} onClick={() => kameraRef.current?.click()}>
              {memproses ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Camera className="size-4" aria-hidden="true" />}
              Ambil foto
            </Button>
            <Button type="button" variant="outline" size="lg" disabled={nonaktif} onClick={() => berkasRef.current?.click()}>
              <FileUp className="size-4" aria-hidden="true" />
              Pilih berkas
            </Button>
          </div>
          {/* Tipe MIME, bukan ekstensi: Android hanya membuka kamera langsung untuk `image/*` atau turunannya. */}
          <input
            ref={kameraRef}
            type="file"
            accept="image/jpeg"
            capture="environment"
            hidden
            aria-label="Foto dari kamera"
            onChange={(event) => void pilih(event, buktiDariKamera)}
          />
          <input
            ref={berkasRef}
            type="file"
            accept={UPLOAD_ACCEPT}
            hidden
            aria-label="Berkas bukti dukung"
            onChange={(event) => void pilih(event, buktiDariBerkas)}
          />
          <p className="text-xs text-content-secondary">{UPLOAD_HINT}</p>
        </>
      ) : null}
      {galat ? (
        <p role="alert" className="text-sm text-feedback-danger">
          {galat}
        </p>
      ) : null}
      <GoogleDriveEvidenceOption status={drive.data} returnTo={returnTo} />
    </div>
  );
}
