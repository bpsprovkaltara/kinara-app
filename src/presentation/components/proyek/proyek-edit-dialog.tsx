"use client";

/**
 * Komponen: ProyekEditDialog
 * Tanggung jawab: Dialog form edit proyek yang sudah ada.
 * useForm (editForm) tetap di page; method diteruskan via props.
 * Markup identik dengan blok EDIT DIALOG di page asal.
 */

import { Controller } from "react-hook-form";
import type {
  UseFormRegister,
  Control,
  FieldErrors,
} from "react-hook-form";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FormError } from "@/presentation/components/ui/form-error";
import { Button } from "@/presentation/components/registry-ui/button";
import { DatePicker } from "@/presentation/components/registry-ui/date-picker";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import type { UpdateProyekInput } from "@/shared/validations/proyek.validation";

interface PicItem {
  id: string;
  namaLengkap: string;
  jabatan: string;
}

interface ProyekEditDialogProps {
  /** Apakah dialog terbuka. */
  open: boolean;
  /** Callback buka/tutup dialog. */
  onOpenChange: (open: boolean) => void;
  /** Handler submit (sudah dibungkus editForm.handleSubmit di page). */
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  /** register dari editForm di page. */
  register: UseFormRegister<UpdateProyekInput>;
  /** control dari editForm di page. */
  control: Control<UpdateProyekInput>;
  /** errors dari editForm.formState di page. */
  errors: FieldErrors<UpdateProyekInput>;
  /** Kode proyek yang sedang diedit (untuk judul dialog). */
  proyekCode: string | undefined;
  /** Daftar PIC yang tersedia (sudah difilter berdasarkan tim di page). */
  picList: PicItem[];
  /** True saat mutasi update sedang berjalan. */
  isPending: boolean;
  /** True jika mutasi update gagal (tampil pesan error). */
  isError: boolean;
}

/** Dialog form untuk mengedit proyek yang sudah ada. */
export function ProyekEditDialog({
  open,
  onOpenChange,
  onSubmit,
  register,
  control,
  errors,
  proyekCode,
  picList,
  isPending,
  isError,
}: ProyekEditDialogProps) {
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
              {...register("name")}
              className={cn("rounded-xl border-border", errors.name && "border-destructive")}
            />
            <FormError message={errors.name?.message} />
          </div>

          <div>
            <Label className="text-foreground mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat proyek"
              {...register("description")}
              className="w-full px-4 py-2.5 rounded-xl border border-border text-sm text-foreground placeholder:text-content-tertiary hover:border-border-strong focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-[color,border-color,box-shadow] duration-fast ease-out resize-none"
            />
            <FormError message={errors.description?.message} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-foreground mb-1.5">Status</Label>
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value || ""}
                    onValueChange={field.onChange}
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
                )}
              />
              <FormError message={errors.status?.message} />
            </div>
            <div>
              <Label className="text-foreground mb-1.5">PIC</Label>
              <Controller
                name="picId"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value || ""}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger className="rounded-xl border-border">
                      <SelectValue placeholder="Pilih Pegawai" />
                    </SelectTrigger>
                    <SelectContent>
                      {picList.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.namaLengkap} - {p.jabatan}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={errors.picId?.message} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-foreground mb-1.5">Tanggal Mulai</Label>
              <Controller
                name="startDate"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    date={field.value ? new Date(field.value as any) : null}
                    onChange={(date) =>
                      field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                    }
                    className={cn("rounded-xl border-border", errors.startDate && "border-destructive")}
                  />
                )}
              />
              <FormError message={errors.startDate?.message} />
            </div>
            <div>
              <Label className="text-foreground mb-1.5">
                Tanggal Selesai
              </Label>
              <Controller
                name="endDate"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    date={field.value ? new Date(field.value as any) : null}
                    onChange={(date) =>
                      field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                    }
                    className={cn("rounded-xl border-border", errors.endDate && "border-destructive")}
                  />
                )}
              />
              <FormError message={errors.endDate?.message} />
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
