"use client";

/**
 * Modul: Komponen: status-keanggotaan-dialog.tsx (issue #54)
 * Tanggung jawab: Dialog ubah status lapangan (SESUAI/TIDAK_AKTIF) + catatan
 *   satu anggota tim. React Hook Form + resolver Zod (AGENTS.md: form wajib
 *   lewat RHF + Zod). Semua mutasi/network tetap di page — komponen ini
 *   hanya presentasi + validasi form.
 */

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/registry-ui/dialog";
import { Button } from "@/presentation/components/registry-ui/button";
import { Label } from "@/presentation/components/registry-ui/label";
import { Textarea } from "@/presentation/components/registry-ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { AvatarInitials } from "./avatar-initials";
import { Loader2, AlertCircle, CheckCircle2, CircleOff } from "lucide-react";
import {
  UpdateAnggotaTimStatusSchema,
  type UpdateAnggotaTimStatusInput,
} from "@/shared/validations/tim.validation";

interface AnggotaDetail {
  id: string;
  status?: "SESUAI" | "TIDAK_AKTIF";
  catatan?: string | null;
  pegawai: {
    id: string;
    nip: string;
    namaLengkap: string;
    jabatan: string;
  };
}

interface StatusKeanggotaanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: AnggotaDetail | null;
  onSubmitStatus: (status: "SESUAI" | "TIDAK_AKTIF", catatan?: string | null) => Promise<void>;
  isLoading?: boolean;
  error?: string | null;
}

/** Komponen: StatusKeanggotaanDialog — ubah status lapangan + catatan (issue #54). */
export function StatusKeanggotaanDialog({
  open,
  onOpenChange,
  member,
  onSubmitStatus,
  isLoading = false,
  error = null,
}: StatusKeanggotaanDialogProps) {
  const form = useForm<UpdateAnggotaTimStatusInput>({
    resolver: zodResolver(UpdateAnggotaTimStatusSchema),
    defaultValues: { status: member?.status ?? "SESUAI", catatan: member?.catatan ?? "" },
  });

  // Reset form setiap dialog dibuka untuk anggota yang berbeda, agar nilai
  // bawaan selalu sesuai status terkini anggota tersebut.
  useEffect(() => {
    if (open && member) {
      form.reset({ status: member.status ?? "SESUAI", catatan: member.catatan ?? "" });
    }
  }, [open, member, form]);

  const handleClose = () => {
    onOpenChange(false);
  };

  const onSubmit = form.handleSubmit(async (data) => {
    try {
      await onSubmitStatus(data.status, data.catatan || null);
      onOpenChange(false);
    } catch {
      // Error ditangani pemanggil (mutation.isError) — dialog tetap terbuka.
    }
  });

  if (!member) return null;

  const watchedStatus = form.watch("status");

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
              {watchedStatus === "TIDAK_AKTIF" ? (
                <CircleOff className="h-5 w-5 text-content-secondary" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-content-secondary" />
              )}
            </div>
            <div className="flex-1">
              <DialogTitle>Ubah Status Lapangan</DialogTitle>
              <DialogDescription>
                Catatan lapangan untuk {member.pegawai.namaLengkap}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4 py-2">
          <div className="bg-muted border border-border rounded-lg p-4">
            <div className="flex items-start gap-3">
              <AvatarInitials name={member.pegawai.namaLengkap} size="lg" />
              <div className="flex-1 min-w-0">
                <p className="text-base font-semibold text-foreground">
                  {member.pegawai.namaLengkap}
                </p>
                <p className="text-xs text-content-secondary font-mono">NIP: {member.pegawai.nip}</p>
                <p className="text-xs text-content-secondary">{member.pegawai.jabatan}</p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status-lapangan">Status Lapangan</Label>
            <Select
              value={form.watch("status")}
              onValueChange={(value) => form.setValue("status", value as "SESUAI" | "TIDAK_AKTIF")}
            >
              <SelectTrigger id="status-lapangan" className="rounded-lg border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SESUAI">Sesuai</SelectItem>
                <SelectItem value="TIDAK_AKTIF">Tidak Aktif</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="catatan-status">Catatan (opsional)</Label>
            <Textarea
              id="catatan-status"
              placeholder="Contoh: sedang tugas belajar, cuti besar, dsb."
              className="rounded-lg border-border"
              {...form.register("catatan")}
            />
            {form.formState.errors.catatan && (
              <p className="text-xs text-destructive">{form.formState.errors.catatan.message}</p>
            )}
          </div>

          {error && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={handleClose} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Menyimpan...
                </>
              ) : (
                "Simpan Status"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
