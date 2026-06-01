"use client";


/**
 * Modul: Komponen: aktivitas-bukti-dialog.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState } from "react";
import { Loader2, Paperclip, Send, ShieldCheck } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/ui/dialog";
import {
  useAktivitasLampiran,
  useApproveAktivitasLampiran,
  useCreateAktivitasLampiran,
  useSubmitAktivitasReview,
  useVerifyAktivitas,
} from "@/presentation/hooks/use-aktivitas";

type AktivitasRow = {
  id: string;
  name: string;
  status: string;
  approvalStatus?: string | null;
};

/** Komponen: AktivitasBuktiDialog. */
export function AktivitasBuktiDialog({
  aktivitas,
  isKetua,
  open,
  onOpenChange,
}: {
  aktivitas: AktivitasRow | null;
  isKetua: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const id = aktivitas?.id ?? "";
  const { data: lampiranRes, isLoading } = useAktivitasLampiran(id);
  const createLampiran = useCreateAktivitasLampiran(id);
  const approveLampiran = useApproveAktivitasLampiran(id);
  const submitReview = useSubmitAktivitasReview();
  const verify = useVerifyAktivitas();

  const [fileUrl, setFileUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  const lampiran = (lampiranRes?.data ?? []) as Array<{
    id: string;
    jenisBukti: string;
    fileUrl?: string | null;
    linkUrl?: string | null;
    status: string;
    keterangan?: string | null;
  }>;

  async function handleAddBukti() {
    if (!fileUrl && !linkUrl) return;
    await createLampiran.mutateAsync({
      jenisBukti: fileUrl ? "FILE" : "LINK",
      fileUrl: fileUrl || undefined,
      linkUrl: linkUrl || undefined,
    });
    setFileUrl("");
    setLinkUrl("");
  }

  if (!aktivitas) return null;

  const canSubmit =
    !isKetua &&
    (aktivitas.status === "DONE" || aktivitas.status === "IN_PROGRESS") &&
    lampiran.some((l) => l.status === "MENUNGGU" || l.status === "DISETUJUI");

  const canVerify =
    isKetua && aktivitas.status === "REVIEW";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Bukti dukung — {aktivitas.name}</DialogTitle>
          <DialogDescription>
            Lampirkan tautan atau URL file, lalu kirim untuk verifikasi ketua tim.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-navy-400" />
          </div>
        ) : (
          <div className="space-y-4">
            <ul className="space-y-2 text-sm">
              {lampiran.length === 0 ? (
                <li className="text-navy-500">Belum ada lampiran.</li>
              ) : (
                lampiran.map((l) => (
                  <li
                    key={l.id}
                    className="flex items-center justify-between gap-2 border border-warm-200 rounded-lg px-3 py-2"
                  >
                    <span className="truncate">
                      {l.fileUrl || l.linkUrl || l.keterangan || l.jenisBukti}
                      <span className="ml-2 text-xs text-navy-400">({l.status})</span>
                    </span>
                    {isKetua && l.status === "MENUNGGU" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={approveLampiran.isPending}
                        onClick={() => approveLampiran.mutateAsync(l.id)}
                      >
                        Setujui
                      </Button>
                    )}
                  </li>
                ))
              )}
            </ul>

            {!isKetua && (
              <div className="space-y-2 border-t pt-3">
                <Label>URL file (opsional)</Label>
                <Input
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                  placeholder="https://..."
                />
                <Label>URL tautan (opsional)</Label>
                <Input
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleAddBukti}
                  disabled={createLampiran.isPending || (!fileUrl && !linkUrl)}
                >
                  {createLampiran.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Paperclip className="h-4 w-4 mr-1" />
                  )}
                  Tambah bukti
                </Button>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          {canSubmit && (
            <Button
              onClick={() => submitReview.mutateAsync(id).then(() => onOpenChange(false))}
              disabled={submitReview.isPending}
            >
              {submitReview.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-1" />
              )}
              Kirim verifikasi
            </Button>
          )}
          {canVerify && (
            <Button
              onClick={() => verify.mutateAsync(id).then(() => onOpenChange(false))}
              disabled={verify.isPending}
            >
              {verify.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4 mr-1" />
              )}
              Verifikasi selesai
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
