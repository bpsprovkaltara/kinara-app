"use client";

/**
 * Modul: Komponen: bukti-dukung-sheet.tsx
 * Tanggung jawab: Panel bukti dukung satu aktivitas di aplikasi mobile — daftar,
 * hapus, dan unggah langsung dari kamera atau berkas. Unggahan yang gagal tetap
 * tampil dengan "Coba lagi" supaya pegawai tidak perlu memotret ulang.
 */

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/presentation/components/registry-ui/sheet";
import { GoogleDriveEvidenceOption } from "@/presentation/components/task/google-drive-evidence-option";
import { HapusBuktiDialog } from "@/presentation/components/task/hapus-bukti-dialog";
import { LampiranStatusBadge } from "@/presentation/components/task/lampiran-status-badge";
import type { UploadedFileInfo } from "@/presentation/components/shared/file-dropzone";
import {
  useAktivitasLampiran,
  useCreateAktivitasLampiran,
  type AktivitasLampiran,
} from "@/presentation/hooks/use-aktivitas";
import { GOOGLE_DRIVE_STATUS_KEY, isDriveUploadFailure, useGoogleDriveStatus } from "@/presentation/hooks/use-google-drive";
import { useUploadFile } from "@/presentation/hooks/use-upload";
import { inferJenisFromExtension, lampiranHref } from "@/shared/utils/lampiran-file-rules";
import { BuktiPicker, type BuktiBaru } from "./bukti-picker";
import type { MobileAktivitasItem } from "./mobile-aktivitas-card";

/** `uploaded` terisi bila berkas sudah sampai di server tetapi belum menjadi bukti dukung. */
type Unggahan = BuktiBaru & { uploaded?: UploadedFileInfo };

/** Aktivitas selesai atau terhambat tidak menerima bukti baru (sama dengan drawer web). */
const STATUS_TERTUTUP = new Set(["DONE", "BLOCKED"]);

function pesanGagal(error: unknown): string {
  // fetch melempar TypeError berbahasa Inggris saat sinyal putus.
  if (error instanceof TypeError) return "Koneksi terputus. Periksa sinyal, lalu coba lagi.";
  return error instanceof Error ? error.message : "Bukti dukung gagal diunggah.";
}

function BuktiDukungSheet({
  item,
  bolehTambah,
  readOnly,
  baru,
  open,
  onOpenChange,
}: {
  item: MobileAktivitasItem;
  bolehTambah: boolean;
  readOnly: boolean;
  /** Bukti dari form Catat aktivitas; langsung diunggah saat panel terbuka. */
  baru?: BuktiBaru;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const daftar = useAktivitasLampiran(item.id);
  const drive = useGoogleDriveStatus(bolehTambah);
  const uploadFile = useUploadFile();
  const createLampiran = useCreateAktivitasLampiran(item.id);

  const [unggahan, setUnggahan] = useState<Unggahan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [akanDihapus, setAkanDihapus] = useState<AktivitasLampiran | null>(null);
  // Naik setiap kali mulai atau batal, supaya hasil unggahan yang dibatalkan diabaikan.
  const giliran = useRef(0);

  async function unggah(bukti: Unggahan) {
    const nomor = ++giliran.current;
    const batal = () => giliran.current !== nomor;
    setUnggahan(bukti);
    setGalat(null);
    let uploaded = bukti.uploaded;
    try {
      uploaded ??= await uploadFile.mutateAsync(bukti.file);
      if (batal()) return; // Berkas sementara dibersihkan cron.
      await createLampiran.mutateAsync({
        jenis: inferJenisFromExtension(uploaded.fileName.split(".").pop() ?? ""),
        judul: bukti.judul,
        filePath: uploaded.filePath,
        originalFileName: uploaded.fileName,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        storage: drive.data?.enabled ? "GDRIVE" : undefined,
      });
      toast.success("Bukti dukung terunggah.");
      if (!batal()) setUnggahan(null);
    } catch (error) {
      if (batal()) return;
      setUnggahan({ ...bukti, uploaded });
      setGalat(pesanGagal(error));
      // Jawaban server bisa hilang di jalan setelah bukti tersimpan; daftar terbaru menunjukkannya.
      void daftar.refetch();
      // Izin bisa baru saja kedaluwarsa; muat ulang agar ajakan menyambungkan tampil.
      if (isDriveUploadFailure(error)) void queryClient.invalidateQueries({ queryKey: GOOGLE_DRIVE_STATUS_KEY });
    }
  }

  function batalkan() {
    giliran.current += 1;
    setUnggahan(null);
    setGalat(null);
  }

  const sudahMulai = useRef(false);
  useEffect(() => {
    if (!baru || sudahMulai.current) return;
    sudahMulai.current = true;
    void unggah(baru);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya sekali saat panel dibuka
  }, []);

  const lampiran = daftar.data?.data ?? [];

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next && unggahan) {
          toast.info("Tunggu unggahan selesai, atau batalkan dulu berkasnya.");
          return;
        }
        onOpenChange(next);
      }}
    >
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]">
        <SheetHeader className="pb-0 pr-10">
          <SheetTitle>Bukti dukung</SheetTitle>
          <SheetDescription>{item.name}</SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-4 px-4">
          {unggahan ? (
            <div className="flex flex-col gap-2 rounded-lg border border-border-default p-3">
              <p className="flex items-center gap-2 text-sm font-medium text-content-primary">
                {galat ? null : <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />}
                <span className="min-w-0 truncate">{unggahan.judul}</span>
              </p>
              {galat ? (
                <p role="alert" className="text-sm text-feedback-danger">{galat}</p>
              ) : (
                <p role="status" className="text-xs text-content-secondary">Mengunggah…</p>
              )}
              <div className="flex gap-2">
                {galat ? (
                  <Button type="button" onClick={() => void unggah(unggahan)}>
                    Coba lagi
                  </Button>
                ) : null}
                <Button type="button" variant="outline" onClick={batalkan}>
                  Batalkan
                </Button>
              </div>
            </div>
          ) : null}

          {bolehTambah && !unggahan ? <BuktiPicker onPick={(bukti) => void unggah(bukti)} /> : null}
          {/* Izin Drive bisa kedaluwarsa saat mengunggah: tampilkan ajakan menyambungkan ulang. */}
          {galat ? <GoogleDriveEvidenceOption status={drive.data} /> : null}

          {daftar.isLoading ? (
            <div role="status" className="flex items-center gap-2 py-2 text-sm text-content-secondary">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Memuat…
            </div>
          ) : daftar.isError && !daftar.data ? (
            <div role="alert" className="flex items-center justify-between gap-2 text-sm text-content-secondary">
              <span>Daftar bukti gagal dimuat.</span>
              <Button type="button" size="sm" variant="outline" onClick={() => daftar.refetch()}>
                Muat ulang
              </Button>
            </div>
          ) : lampiran.length === 0 ? (
            <p className="text-sm text-content-secondary">Belum ada bukti dukung.</p>
          ) : (
            <ul aria-label="Daftar bukti dukung" className="flex list-none flex-col gap-2 ps-0 *:mt-0">
              {lampiran.map((l) => {
                const href = lampiranHref(l);
                return (
                  <li key={l.id} className="flex flex-col gap-1 rounded-lg border border-border-default p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 break-words text-sm font-medium text-content-primary">{l.judul}</p>
                      <LampiranStatusBadge status={l.status} />
                    </div>
                    {l.status === "REJECTED" && l.catatanRevisi ? (
                      <p className="text-sm text-feedback-danger">{l.catatanRevisi}</p>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      {href ? (
                        <Button asChild size="sm" variant="ghost">
                          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Buka bukti ${l.judul}`}>
                            <ExternalLink className="size-4" aria-hidden="true" />
                            Buka
                          </a>
                        </Button>
                      ) : null}
                      {!readOnly && l.canDelete ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          aria-label={`Hapus bukti ${l.judul}`}
                          onClick={() => setAkanDihapus(l)}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                          Hapus
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <HapusBuktiDialog aktivitasId={item.id} target={akanDihapus} onClose={() => setAkanDihapus(null)} />
      </SheetContent>
    </Sheet>
  );
}

/**
 * Satu panel per halaman, bukan per kartu: daftar aktivitas dimuat ulang saat aplikasi
 * kembali dari kamera, dan bila gagal kartunya hilang bersama foto yang belum terunggah.
 */
export function useBuktiDukungSheet({ pegawaiId, readOnly }: { pegawaiId: string | undefined; readOnly: boolean }) {
  const [aktif, setAktif] = useState<{ key: number; item: MobileAktivitasItem; baru?: BuktiBaru } | null>(null);
  const [open, setOpen] = useState(false);

  function openBukti(item: MobileAktivitasItem, baru?: BuktiBaru) {
    setAktif((sebelumnya) => ({ key: (sebelumnya?.key ?? 0) + 1, item, baru }));
    setOpen(true);
  }

  // Ketua melihat catatan belum tertaut milik anggotanya, Kepala juga yang tertaut ke RK SKP; di `/m` ia hanya menambah bukti pada miliknya sendiri.
  const milikSendiri = !["BELUM_TERTAUT", "TERTAUT_RK_SKP"].includes(aktif?.item.statusTautan ?? "") || aktif?.item.pegawaiId === pegawaiId;

  const buktiSheet = aktif ? (
    <BuktiDukungSheet
      key={aktif.key}
      item={aktif.item}
      baru={aktif.baru}
      readOnly={readOnly}
      bolehTambah={!readOnly && milikSendiri && !STATUS_TERTUTUP.has(aktif.item.status)}
      open={open}
      onOpenChange={setOpen}
    />
  ) : null;

  return { openBukti, buktiSheet };
}
