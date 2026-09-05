"use client";

/**
 * Komponen: ProyekCreateDialog
 * Tanggung jawab: Dialog form tambah proyek baru.
 * useForm (createForm) tetap di page; method diteruskan via props.
 * Markup identik dengan blok CREATE DIALOG di page asal.
 */

import { Controller } from "react-hook-form";
import type {
  UseFormRegister,
  Control,
  FieldErrors,
  UseFormSetValue,
} from "react-hook-form";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FormError } from "@/presentation/components/ui/form-error";
import { Button } from "@/presentation/components/ui/button";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import type { z } from "zod";
import { CreateProyekSchema } from "@/shared/validations/proyek.validation";
import type { CreateProyekInput } from "@/shared/validations/proyek.validation";

interface RKKetuaItem {
  id: string;
  code: string;
  name: string;
  timId?: string;
}

interface PicItem {
  id: string;
  namaLengkap: string;
  jabatan: string;
}

interface ProyekCreateDialogProps {
  /** Apakah dialog terbuka. */
  open: boolean;
  /** Callback buka/tutup dialog. */
  onOpenChange: (open: boolean) => void;
  /** Handler submit (sudah dibungkus createForm.handleSubmit di page). */
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  /** register dari createForm di page. */
  register: UseFormRegister<z.input<typeof CreateProyekSchema>>;
  /** control dari createForm di page. */
  control: Control<z.input<typeof CreateProyekSchema>>;
  /** errors dari createForm.formState di page. */
  errors: FieldErrors<z.input<typeof CreateProyekSchema>>;
  /** setValue dari createForm di page. */
  setValue: UseFormSetValue<z.input<typeof CreateProyekSchema>>;
  /** ID RK Ketua yang dipilih saat ini (dipakai untuk disabled state PIC). */
  rkKetuaId: string | undefined;
  /** Daftar RK Ketua untuk pilihan select. */
  rkKetuaList: RKKetuaItem[];
  /** Daftar PIC yang tersedia (sudah difilter berdasarkan tim di page). */
  picList: PicItem[];
  /** True saat mutasi create sedang berjalan. */
  isPending: boolean;
  /** True jika mutasi create gagal (tampil pesan error). */
  isError: boolean;
}

/** Dialog form untuk membuat proyek baru. */
export function ProyekCreateDialog({
  open,
  onOpenChange,
  onSubmit,
  register,
  control,
  errors,
  setValue,
  rkKetuaId,
  rkKetuaList,
  picList,
  isPending,
  isError,
}: ProyekCreateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Tambah Proyek Baru</DialogTitle>
          <DialogDescription>
            Buat proyek baru di bawah RK Ketua yang dipilih.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">
                Kode Proyek{" "}
                <span className="text-navy-400">(opsional)</span>
              </Label>
              <Input
                placeholder="Auto-generated (misal: PRY-01)"
                {...register("code")}
                onChange={(e) => {
                  const value = e.target.value.toUpperCase();
                  setValue("code", value);
                }}
                className={cn("rounded-xl border-warm-200", errors.code && "border-red-400")}
              />
              <FormError message={errors.code?.message} />
              {!errors.code && (
                <p className="text-xs text-navy-400 mt-1">
                  Kosongkan untuk generate otomatis
                </p>
              )}
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Status</Label>
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value || "DRAFT"}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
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
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Nama Proyek</Label>
            <Input
              placeholder="Nama proyek"
              {...register("name")}
              className={cn("rounded-xl border-warm-200", errors.name && "border-red-400")}
            />
            <FormError message={errors.name?.message} />
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat proyek"
              {...register("description")}
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
            />
            <FormError message={errors.description?.message} />
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">RK Ketua</Label>
            <Controller
              name="rkKetuaId"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value || ""}
                  onValueChange={field.onChange}
                >
                  <SelectTrigger className={cn("rounded-xl border-warm-200", errors.rkKetuaId && "border-red-400")}>
                    <SelectValue placeholder="Pilih RK Ketua" />
                  </SelectTrigger>
                  <SelectContent>
                    {rkKetuaList.map((rk) => (
                      <SelectItem key={rk.id} value={rk.id}>
                        {rk.code} - {rk.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FormError message={errors.rkKetuaId?.message} />
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">
              PIC (Penanggung Jawab)
            </Label>
            <Controller
              name="picId"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value || ""}
                  onValueChange={field.onChange}
                  disabled={!rkKetuaId}
                >
                  <SelectTrigger className={cn("rounded-xl border-warm-200", errors.picId && "border-red-400")}>
                    <SelectValue placeholder={rkKetuaId ? "Pilih Pegawai" : "Pilih RK Ketua terlebih dahulu"} />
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">Tanggal Mulai</Label>
              <Controller
                name="startDate"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    date={field.value ? new Date(field.value as any) : undefined}
                    onSelect={(date) =>
                      field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                    }
                    className={cn("rounded-xl border-warm-200", errors.startDate && "border-red-400")}
                  />
                )}
              />
              <FormError message={errors.startDate?.message} />
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">
                Tanggal Selesai
              </Label>
              <Controller
                name="endDate"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    date={field.value ? new Date(field.value as any) : undefined}
                    onSelect={(date) =>
                      field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                    }
                    className={cn("rounded-xl border-warm-200", errors.endDate && "border-red-400")}
                  />
                )}
              />
              <FormError message={errors.endDate?.message} />
            </div>
          </div>

          {isError && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              Gagal membuat proyek. Silakan coba lagi.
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
                "Simpan Proyek"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
