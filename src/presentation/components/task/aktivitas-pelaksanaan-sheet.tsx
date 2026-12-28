"use client";

/**
 * Drawer pelaksanaan aktivitas: lampiran bukti dukung, submit review, verifikasi ketua.
 */

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Loader2,
  Paperclip,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { FormSheet } from "@/presentation/components/shared/form-sheet";
import { FileDropzone, type UploadedFileInfo } from "@/presentation/components/shared/file-dropzone";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { Textarea } from "@/presentation/components/registry-ui/textarea";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import { useUploadFile } from "@/presentation/hooks/use-upload";
import { useKategoriPekerjaan } from "@/presentation/hooks/use-kategori-pekerjaan";
import {
  useAktivitasLampiran,
  useApproveAktivitasLampiran,
  useCreateAktivitasLampiran,
  useDeleteAktivitasLampiran,
  useRejectAktivitasLampiran,
  useSubmitAktivitasReview,
  useVerifyAktivitas,
  type AktivitasLampiran,
  type LampiranStatus,
} from "@/presentation/hooks/use-aktivitas";
import { inferJenisFromExtension } from "@/shared/utils/lampiran-file-rules";
import { cn } from "@/shared/utils/cn";
import {
  AKTIVITAS_NILAI_RANGES,
  AKTIVITAS_NILAI_RANGE_LABELS,
  type AktivitasNilaiRange,
} from "@/shared/constants/task.constants";
import { LampiranPreview } from "@/presentation/components/task/lampiran-preview";
import { AktivitasBahanContext } from "@/presentation/components/task/aktivitas-bahan-context";
import { GoogleDriveEvidenceOption } from "@/presentation/components/task/google-drive-evidence-option";
import { GOOGLE_DRIVE_STATUS_KEY, useGoogleDriveStatus } from "@/presentation/hooks/use-google-drive";
import { ApiError } from "@/shared/lib/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/** Kode `details.reason` dari server saat unggahan ke Drive gagal; berkas terunggah masih bisa dicoba lagi. */
const DRIVE_UPLOAD_FAILED = "GOOGLE_DRIVE_UPLOAD_FAILED";

function isDriveUploadFailure(e: unknown): e is ApiError {
  return e instanceof ApiError && (e.details as { reason?: string } | undefined)?.reason === DRIVE_UPLOAD_FAILED;
}

export type AktivitasPelaksanaanRow = {
  id: string;
  name: string;
  code?: string;
  status: string;
  origin?: string | null;
  approvalStatus?: string | null;
  kategoriPekerjaanId?: string | null;
  dueDate?: string | null;
  description?: string | null;
  rentangNilai?: string | null;
  dinilaiAt?: string | null;
  /** ID kegiatan terkait; dipakai untuk menampilkan bahan konteks kegiatan. */
  kegiatanId?: string | null;
};

const LAMPIRAN_STATUS_LABEL: Record<LampiranStatus, string> = {
  PENDING: "Menunggu",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
};

const LAMPIRAN_STATUS_CLASS: Record<LampiranStatus, string> = {
  PENDING: "bg-warning-bg text-content-accent border-warning/30",
  APPROVED: "bg-success-bg text-success border-success/30",
  REJECTED: "bg-destructive/10 text-destructive border-destructive/30",
};

function isActiveTask(aktivitas: AktivitasPelaksanaanRow): boolean {
  if (aktivitas.origin === "BOTTOM_UP") {
    return aktivitas.approvalStatus === "DISETUJUI";
  }
  return true;
}

function canSubmitForReview(
  aktivitas: AktivitasPelaksanaanRow,
  lampiran: AktivitasLampiran[],
  minLampiran: number,
): boolean {
  if (!["IN_PROGRESS", "REVISI"].includes(aktivitas.status)) return false;
  if (!isActiveTask(aktivitas)) return false;
  if (lampiran.some((l) => l.status === "REJECTED")) return false;
  return lampiran.length >= minLampiran;
}

function submitHint(
  aktivitas: AktivitasPelaksanaanRow,
  lampiran: AktivitasLampiran[],
  minLampiran: number,
): string | null {
  if (!isActiveTask(aktivitas)) {
    return "Usulan tugas belum disetujui ketua tim.";
  }
  if (!["IN_PROGRESS", "REVISI"].includes(aktivitas.status)) {
    return "Ubah status aktivitas ke Sedang dikerjakan atau Revisi sebelum mengirim verifikasi.";
  }
  if (lampiran.some((l) => l.status === "REJECTED")) {
    return "Hapus bukti yang ditolak sebelum mengirim verifikasi.";
  }
  if (lampiran.length < minLampiran) {
    return `Minimal ${minLampiran} bukti dukung diperlukan (saat ini ${lampiran.length}).`;
  }
  return null;
}

function getNilaiRange(value?: string | null) {
  return AKTIVITAS_NILAI_RANGES.find((range) => range.value === value) ?? null;
}

/** Komponen: AktivitasPelaksanaanSheet. */
export function AktivitasPelaksanaanSheet({
  aktivitas,
  isKetua,
  readOnly = false,
  open,
  onOpenChange,
}: {
  aktivitas: AktivitasPelaksanaanRow | null;
  isKetua: boolean;
  readOnly?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const id = aktivitas?.id ?? "";
  const { data: lampiranRes, isLoading } = useAktivitasLampiran(id);
  const { data: kategoriList } = useKategoriPekerjaan();
  const uploadFile = useUploadFile();
  const createLampiran = useCreateAktivitasLampiran(id);
  const approveLampiran = useApproveAktivitasLampiran(id);
  const rejectLampiran = useRejectAktivitasLampiran(id);
  const deleteLampiran = useDeleteAktivitasLampiran(id);
  const submitReview = useSubmitAktivitasReview();
  const queryClient = useQueryClient();
  const { data: driveStatus } = useGoogleDriveStatus(open && !readOnly && !isKetua);
  const needsDriveConnection = !!driveStatus?.enabled && !driveStatus.connection?.connected;
  const verify = useVerifyAktivitas();

  const [judul, setJudul] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [uploaded, setUploaded] = useState<UploadedFileInfo | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [driveFailed, setDriveFailed] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [catatanRevisi, setCatatanRevisi] = useState("");
  const [deleting, setDeleting] = useState<AktivitasLampiran | null>(null);
  const [selectedRentangNilai, setSelectedRentangNilai] = useState<AktivitasNilaiRange | "">("");

  const lampiran = lampiranRes?.data ?? [];
  const pendingLampiran = lampiran.filter((l) => l.status === "PENDING").length;
  const hasRejectedLampiran = lampiran.some((l) => l.status === "REJECTED");
  const hasApprovedLampiran = lampiran.some((l) => l.status === "APPROVED");

  const minLampiran = useMemo(() => {
    if (!aktivitas?.kategoriPekerjaanId || !kategoriList) return 1;
    const k = kategoriList.find((x) => x.id === aktivitas.kategoriPekerjaanId);
    return k?.minLampiran ?? 1;
  }, [aktivitas?.kategoriPekerjaanId, kategoriList]);

  const canAddBukti = !readOnly && !isKetua && aktivitas && !["DONE", "BLOCKED"].includes(aktivitas.status);
  const canSubmit =
    !readOnly && aktivitas && canSubmitForReview(aktivitas, lampiran, minLampiran);
  const canVerify = !readOnly && isKetua && aktivitas?.status === "REVIEW";
  const needsNilai =
    canVerify && pendingLampiran === 0 && !hasRejectedLampiran && hasApprovedLampiran;
  const canFinishReview =
    canVerify &&
    pendingLampiran === 0 &&
    (hasRejectedLampiran || (hasApprovedLampiran && !!selectedRentangNilai));
  const hint = aktivitas ? submitHint(aktivitas, lampiran, minLampiran) : null;
  const nilaiRange = getNilaiRange(aktivitas?.rentangNilai);

  useEffect(() => {
    setSelectedRentangNilai(
      aktivitas?.rentangNilai
        ? (aktivitas.rentangNilai as AktivitasNilaiRange)
        : "",
    );
  }, [aktivitas?.id, aktivitas?.rentangNilai]);

  function resetForm() {
    setJudul("");
    setLinkUrl("");
    setUploaded(null);
    setFormError(null);
    setDriveFailed(false);
  }

  async function handleUpload(file: File): Promise<UploadedFileInfo> {
    if (!judul.trim()) {
      setJudul(file.name.replace(/\.[^.]+$/, ""));
    }
    const info = await uploadFile.mutateAsync(file);
    setUploaded(info);
    setLinkUrl("");
    return info;
  }

  async function handleSaveBukti() {
    if (!aktivitas) return;
    setFormError(null);
    setDriveFailed(false);

    const title = judul.trim() || uploaded?.fileName || "Bukti dukung";
    const hasFile = !!uploaded?.filePath;
    const hasLink = !!linkUrl.trim();

    if (!hasFile && !hasLink) {
      setFormError("Unggah file atau isi URL tautan bukti.");
      return;
    }
    if (hasFile && hasLink) {
      setFormError("Pilih salah satu: file atau URL, tidak keduanya.");
      return;
    }

    let jenis = "LINK";
    if (hasFile && uploaded) {
      const ext = uploaded.fileName.split(".").pop() ?? "";
      jenis = inferJenisFromExtension(ext);
    }

    const input = {
      jenis,
      judul: title,
      url: hasLink ? linkUrl.trim() : undefined,
      filePath: hasFile ? uploaded!.filePath : undefined,
      originalFileName: hasFile ? uploaded!.fileName : undefined,
      mimeType: hasFile ? uploaded!.mimeType : undefined,
      sizeBytes: hasFile ? uploaded!.sizeBytes : undefined,
      storage: hasFile && driveStatus?.enabled ? ("GDRIVE" as const) : undefined,
    };
    try {
      await createLampiran.mutateAsync(input);
      resetForm();
    } catch (e) {
      if (isDriveUploadFailure(e)) {
        setDriveFailed(true);
        // Izin bisa baru saja kedaluwarsa; muat ulang agar ajakan menyambungkan tampil.
        void queryClient.invalidateQueries({ queryKey: GOOGLE_DRIVE_STATUS_KEY });
      }
      setFormError(e instanceof Error ? e.message : "Gagal menyimpan bukti");
    }
  }

  async function handleDelete(target: AktivitasLampiran): Promise<boolean> {
    let fileLeftBehind: boolean;
    try {
      fileLeftBehind = !!(await deleteLampiran.mutateAsync(target.id)).data?.fileLeftBehind;
    } catch {
      return false; // Dialog tetap terbuka dan menampilkan deleteLampiran.error.
    }
    if (!fileLeftBehind) {
      toast.success("Bukti dukung dihapus.");
    } else if (target.storage === "GDRIVE") {
      toast.warning("Bukti dihapus dari Kinara, tetapi berkasnya gagal dihapus dari Google Drive. Hapus langsung di Google Drive pengunggah.");
    } else {
      toast.warning("Bukti dihapus, tetapi berkasnya masih ada di server. Hubungi pengelola Kinara.");
    }
    return true;
  }

  async function handleReject(lampiranId: string) {
    if (!catatanRevisi.trim()) {
      setFormError("Catatan revisi wajib diisi saat menolak bukti.");
      return;
    }
    try {
      await rejectLampiran.mutateAsync({ lampiranId, catatanRevisi: catatanRevisi.trim() });
      setRejectingId(null);
      setCatatanRevisi("");
      setFormError(null);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Gagal menolak bukti");
    }
  }

  if (!aktivitas) return null;

  return (
    <FormSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          resetForm();
          setRejectingId(null);
          setCatatanRevisi("");
        }
        onOpenChange(next);
      }}
      title="Pelaksanaan aktivitas"
      description="Lampirkan bukti dukung lalu kirim untuk verifikasi ketua tim."
      className="sm:max-w-xl"
      footer={
        <div className="flex flex-col gap-2 w-full">
          {formError && (
            <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">{formError}</p>
          )}
          <div className="flex flex-wrap gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Tutup
            </Button>
            {canSubmit && (
              <Button
                onClick={() =>
                  submitReview.mutateAsync(id).then(() => onOpenChange(false))
                }
                disabled={submitReview.isPending}
              >
                {submitReview.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : (
                  <Send className="h-4 w-4 mr-1" />
                )}
                Kirim verifikasi
              </Button>
            )}
            {canVerify && (
              <Button
                onClick={() =>
                  verify
                    .mutateAsync({
                      id,
                      rentangNilai: selectedRentangNilai || undefined,
                    })
                    .then(() => onOpenChange(false))
                }
                disabled={verify.isPending || !canFinishReview}
              >
                {verify.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : (
                  <ShieldCheck className="h-4 w-4 mr-1" />
                )}
                {hasRejectedLampiran ? "Kirim revisi" : "Verifikasi selesai"}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2">
          <p className="font-medium text-foreground">{aktivitas.name}</p>
          {aktivitas.code && (
            <p className="text-xs text-muted-foreground font-mono">{aktivitas.code}</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={aktivitas.status as "TODO"} />
            {aktivitas.dueDate && (
              <span className="text-xs text-muted-foreground">
                Tenggat: {aktivitas.dueDate.slice(0, 10)}
              </span>
            )}
          </div>
          {aktivitas.description && (
            <p className="text-sm text-content-secondary">{aktivitas.description}</p>
          )}
          {nilaiRange && (
            <Badge
              variant="outline"
              className={cn("w-fit text-[11px]", nilaiRange.badgeClass)}
            >
              {AKTIVITAS_NILAI_RANGE_LABELS[nilaiRange.value]}
            </Badge>
          )}
        </div>

        {/* Bahan konteks kegiatan — tampil read-only jika aktivitas terkait kegiatan */}
        <AktivitasBahanContext kegiatanId={aktivitas.kegiatanId} />

        <div className="space-y-3">
          <h3 className="text-sm font-medium text-foreground flex items-center gap-2">
            <Paperclip className="h-4 w-4" />
            Bukti dukung ({lampiran.length})
          </h3>

          {isLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : lampiran.length === 0 ? (
            <p className="text-sm text-muted-foreground rounded-lg border border-dashed border-border px-3 py-4 text-center">
              Belum ada bukti dilampirkan.
            </p>
          ) : (
            <ul className="space-y-2">
              {lampiran.map((l) => {
                return (
                  <li
                    key={l.id}
                    className="rounded-lg border border-border bg-card px-3 py-2.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">{l.judul}</p>
                        <p className="text-xs text-muted-foreground">{l.jenis}</p>
                        {l.status === "REJECTED" && l.catatanRevisi && (
                          <p className="text-xs text-destructive mt-1">{l.catatanRevisi}</p>
                        )}
                      </div>
                      <Badge
                        variant="outline"
                        className={cn("shrink-0 text-[10px]", LAMPIRAN_STATUS_CLASS[l.status])}
                      >
                        {LAMPIRAN_STATUS_LABEL[l.status]}
                      </Badge>
                    </div>
                    <LampiranPreview lampiran={{ ...l, judul: l.judul }} />
                    {!readOnly && l.canDelete && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-8 text-destructive"
                        aria-label={`Hapus bukti ${l.judul}`}
                        onClick={() => {
                          deleteLampiran.reset();
                          setDeleting(l);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 mr-1" />
                        Hapus
                      </Button>
                    )}
                    {!readOnly && isKetua && l.status === "PENDING" && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8"
                          disabled={approveLampiran.isPending}
                          onClick={() => approveLampiran.mutateAsync(l.id)}
                        >
                          <Check className="h-3.5 w-3.5 mr-1 text-success" />
                          Setujui
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8"
                          onClick={() => {
                            setRejectingId(l.id);
                            setCatatanRevisi("");
                          }}
                        >
                          <X className="h-3.5 w-3.5 mr-1 text-destructive" />
                          Tolak
                        </Button>
                      </div>
                    )}
                    {rejectingId === l.id && (
                      <div className="space-y-2 pt-1 border-t border-border">
                        <Label className="text-xs">Catatan revisi</Label>
                        <Textarea
                          value={catatanRevisi}
                          onChange={(e) => setCatatanRevisi(e.target.value)}
                          rows={2}
                          placeholder="Alasan penolakan bukti..."
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={rejectLampiran.isPending}
                            onClick={() => handleReject(l.id)}
                          >
                            Konfirmasi tolak
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setRejectingId(null)}
                          >
                            Batal
                          </Button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {canAddBukti && (
          <div className="space-y-3 border-t border-border pt-4">
            <h3 className="text-sm font-medium text-foreground">Tambah bukti</h3>
            <div className="space-y-2">
              <Label>Judul bukti</Label>
              <Input
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Laporan mingguan"
              />
            </div>
            <div className="space-y-2">
              <Label>File</Label>
              {/* Berkas yang sudah terpilih tetap bisa dibatalkan walau izin Drive kedaluwarsa di tengah unggah. */}
              {(!needsDriveConnection || uploaded) && (
                <FileDropzone
                  value={uploaded}
                  onUpload={handleUpload}
                  onClear={() => {
                    setUploaded(null);
                    setDriveFailed(false);
                  }}
                  disabled={createLampiran.isPending || !!linkUrl.trim()}
                />
              )}
              <GoogleDriveEvidenceOption status={driveStatus} />
            </div>
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">atau</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label>URL tautan</Label>
              <Input
                value={linkUrl}
                onChange={(e) => {
                  setLinkUrl(e.target.value);
                  if (e.target.value.trim()) setUploaded(null);
                }}
                placeholder="https://..."
                disabled={!!uploaded}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={handleSaveBukti}
              disabled={createLampiran.isPending}
            >
              {createLampiran.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <Paperclip className="h-4 w-4 mr-1" />
              )}
              {driveFailed && uploaded ? "Coba lagi" : "Simpan bukti"}
            </Button>
          </div>
        )}

        {canVerify && (
          <div className="space-y-3 border-t border-border pt-4">
            <div>
              <h3 className="text-sm font-medium text-foreground">Penilaian ketua tim</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Pilih rentang nilai final setelah seluruh bukti dukung disetujui.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {AKTIVITAS_NILAI_RANGES.map((range) => {
                const isSelected = selectedRentangNilai === range.value;
                return (
                  <button
                    key={range.value}
                    type="button"
                    disabled={hasRejectedLampiran}
                    onClick={() => setSelectedRentangNilai(range.value)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                      range.badgeClass,
                      isSelected && range.activeClass,
                    )}
                  >
                    <span className="block text-sm font-semibold">{range.range}</span>
                    <span className="block text-xs">{range.label}</span>
                  </button>
                );
              })}
            </div>
            {pendingLampiran > 0 && (
              <p className="text-xs text-content-accent bg-warning-bg border border-warning/30 rounded-lg px-3 py-2">
                Selesaikan verifikasi semua bukti sebelum memberi nilai akhir.
              </p>
            )}
            {hasRejectedLampiran && (
              <p className="text-xs text-destructive bg-destructive/10 border border-destructive/30 rounded-lg px-3 py-2">
                Ada bukti ditolak. Aktivitas akan dikembalikan ke Revisi tanpa nilai final.
              </p>
            )}
            {needsNilai && !selectedRentangNilai && (
              <p className="text-xs text-content-secondary bg-primary/5 border border-border rounded-lg px-3 py-2">
                Pilih salah satu badge rentang nilai untuk menyelesaikan aktivitas.
              </p>
            )}
          </div>
        )}

        {hint && !isKetua && !readOnly && (
          <p className="text-xs text-content-accent bg-warning-bg border border-warning/30 rounded-lg px-3 py-2">
            {hint}
          </p>
        )}

        {canVerify && (
          <p className="text-xs text-content-secondary bg-primary/5 border border-border rounded-lg px-3 py-2">
            Setujui atau tolak setiap bukti, lalu klik Verifikasi selesai. Aktivitas menjadi
            Selesai jika semua bukti disetujui, atau Revisi jika ada bukti ditolak.
          </p>
        )}
      </div>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(next) => {
          if (!next) setDeleting(null);
        }}
        title="Hapus bukti dukung?"
        description={
          deleting &&
          (deleting.storage === "LINK"
            ? `"${deleting.judul}" dihapus dari aktivitas ini. Berkas di tautannya tidak ikut terhapus.`
            : `"${deleting.judul}" dan berkasnya dihapus permanen, tidak bisa dikembalikan.`)
        }
        confirmLabel="Hapus"
        busyLabel="Menghapus…"
        variant="destructive"
        showReason={false}
        error={deleteLampiran.error?.message}
        onConfirm={() => (deleting ? handleDelete(deleting) : undefined)}
      />
    </FormSheet>
  );
}
