"use client";

/**
 * Komponen dialog edit proyek pada halaman detail proyek.
 * Menerima metode editForm dari page (react-hook-form) dan handler submit yang sudah dibungkus handleSubmit.
 * Hanya bertanggung jawab atas presentasi — semua state & logika dikelola page.
 */

import { Loader2 } from "lucide-react";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { DatePicker } from "@/presentation/components/registry-ui/date-picker";
import type { UseFormRegister, UseFormWatch, UseFormSetValue, FieldErrors } from "react-hook-form";

/** Tipe nilai form edit proyek */
export interface UpdateProyekFormValues {
  name: string;
  description?: string;
  picId: string;
  status: "DRAFT" | "BERJALAN" | "SELESAI" | "DIBATALKAN";
  startDate?: string;
  endDate?: string;
}

interface ProyekDetailEditDialogProps {
  /** Status buka/tutup dialog */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Kode proyek untuk ditampilkan di deskripsi dialog */
  proyekCode: string;
  /** Handler submit form — sudah dibungkus editForm.handleSubmit(...) dari page */
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  /** Metode react-hook-form yang dioper dari page */
  register: UseFormRegister<UpdateProyekFormValues>;
  watch: UseFormWatch<UpdateProyekFormValues>;
  setValue: UseFormSetValue<UpdateProyekFormValues>;
  errors: FieldErrors<UpdateProyekFormValues>;
  /** Daftar pegawai untuk pilihan PIC */
  picPegawaiList: Array<{ id: string; namaLengkap: string; jabatan: string }>;
  /** Status loading & error dari mutation update */
  isPending: boolean;
  isError: boolean;
}

/**
 * Dialog edit informasi proyek pada halaman detail.
 * Semua state form dan handler tetap dikelola oleh page induk.
 */
export function ProyekDetailEditDialog({
  open,
  onOpenChange,
  proyekCode,
  onSubmit,
  register,
  watch,
  setValue,
  errors,
  picPegawaiList,
  isPending,
  isError,
}: ProyekDetailEditDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit Proyek</DialogTitle>
          <DialogDescription>
            Ubah informasi proyek {proyekCode}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 py-2">
          <div>
            <Label className="text-foreground mb-1.5">Nama Proyek</Label>
            <Input
              placeholder="Nama proyek"
              className="rounded-xl border-border"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-destructive mt-1">
                {errors.name.message}
              </p>
            )}
          </div>

          <div>
            <Label className="text-foreground mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat proyek"
              className="w-full px-4 py-2.5 rounded-xl border border-border text-sm text-foreground placeholder:text-content-tertiary hover:border-border-strong focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-[color,border-color,box-shadow] duration-fast ease-out resize-none"
              {...register("description")}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-foreground mb-1.5">Status</Label>
              <Select
                value={watch("status")}
                onValueChange={(v) =>
                  setValue(
                    "status",
                    v as UpdateProyekFormValues["status"],
                  )
                }
              >
                <SelectTrigger className="rounded-xl border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="BERJALAN">Berjalan</SelectItem>
                  <SelectItem value="SELESAI">Selesai</SelectItem>
                  <SelectItem value="DIBATALKAN">Dibatalkan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-foreground mb-1.5">PIC</Label>
              <Select
                value={watch("picId")}
                onValueChange={(v) => setValue("picId", v)}
              >
                <SelectTrigger className="rounded-xl border-border">
                  <SelectValue placeholder="Pilih Pegawai" />
                </SelectTrigger>
                <SelectContent>
                  {picPegawaiList.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.namaLengkap} - {p.jabatan}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-foreground mb-1.5">Tanggal Mulai</Label>
              <DatePicker
                date={
                  watch("startDate")
                    ? new Date(watch("startDate")!)
                    : null
                }
                onChange={(date) =>
                  setValue(
                    "startDate",
                    date ? format(date, "yyyy-MM-dd") : "",
                  )
                }
                className="rounded-xl border-border"
              />
            </div>
            <div>
              <Label className="text-foreground mb-1.5">
                Tanggal Selesai
              </Label>
              <DatePicker
                date={
                  watch("endDate")
                    ? new Date(watch("endDate")!)
                    : null
                }
                onChange={(date) =>
                  setValue(
                    "endDate",
                    date ? format(date, "yyyy-MM-dd") : "",
                  )
                }
                className="rounded-xl border-border"
              />
            </div>
          </div>

          {isError && (
            <p className="text-sm text-destructive bg-error-bg p-3 rounded-lg">
              Gagal mengubah proyek. Silakan coba lagi.
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                "Simpan Perubahan"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
