"use client";

/**
 * Komponen: TimEditDialog
 * Tanggung jawab: Dialog form edit tim yang sudah ada.
 * useForm (editForm) tetap di page; method diteruskan via props.
 * Markup identik dengan blok EDIT DIALOG di page asal.
 */

import { Controller } from "react-hook-form";
import type { UseFormRegister, Control, FieldErrors } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FormError } from "@/presentation/components/ui/form-error";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { Checkbox } from "@/presentation/components/registry-ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import type { UpdateTimInput } from "@/shared/validations/tim.validation";

interface IKUItem {
  id: string;
  code: string;
  name: string;
}

interface TimEditDialogProps {
  /** Apakah dialog terbuka. */
  open: boolean;
  /** Callback buka/tutup dialog. */
  onOpenChange: (open: boolean) => void;
  /** Handler submit (sudah dibungkus editForm.handleSubmit di page). */
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  /** register dari editForm di page. */
  register: UseFormRegister<UpdateTimInput>;
  /** control dari editForm di page. */
  control: Control<UpdateTimInput>;
  /** errors dari editForm.formState di page. */
  errors: FieldErrors<UpdateTimInput>;
  /** Nama tim yang sedang diedit (untuk judul dialog). */
  namaTim: string | undefined;
  /** Daftar IKU untuk checkbox. */
  ikuList: IKUItem[];
  /** True saat mutasi update sedang berjalan. */
  isPending: boolean;
  /** True jika mutasi update gagal (tampil pesan error). */
  isError: boolean;
}

/** Dialog form untuk mengedit tim yang sudah ada. */
export function TimEditDialog({
  open,
  onOpenChange,
  onSubmit,
  register,
  control,
  errors,
  namaTim,
  ikuList,
  isPending,
  isError,
}: TimEditDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit Tim</DialogTitle>
          <DialogDescription>Ubah informasi tim {namaTim}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 py-2">
          <div>
            <Label className="text-navy-700 mb-1.5">Nama Tim</Label>
            <Input
              placeholder="Nama tim"
              {...register("name")}
              className={cn(
                "rounded-xl border-warm-200",
                errors.name && "border-red-400",
              )}
            />
            <FormError message={errors.name?.message} />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat tim"
              {...register("description")}
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
            />
            <FormError message={errors.description?.message} />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">
              Pilih IKU <span className="text-red-500">*</span>
            </Label>
            <Controller
              name="ikuIds"
              control={control}
              render={({ field }) => (
                <div
                  className={cn(
                    "max-h-48 overflow-y-auto border border-warm-200 rounded-xl p-3 space-y-2",
                    errors.ikuIds && "border-red-400",
                  )}
                >
                  {ikuList.length === 0 ? (
                    <p className="text-sm text-navy-400 text-center py-4">
                      Belum ada IKU. Silakan buat IKU terlebih dahulu.
                    </p>
                  ) : (
                    ikuList.map((iku) => (
                      <div key={iku.id} className="flex items-start gap-3">
                        <Checkbox
                          id={`edit-iku-${iku.id}`}
                          checked={field.value?.includes(iku.id)}
                          onCheckedChange={(checked) => {
                            const current = field.value || [];
                            if (checked) {
                              field.onChange([...current, iku.id]);
                            } else {
                              field.onChange(
                                current.filter((id: string) => id !== iku.id),
                              );
                            }
                          }}
                        />
                        <Label
                          htmlFor={`edit-iku-${iku.id}`}
                          className="text-sm text-navy-700 font-normal cursor-pointer flex-1"
                        >
                          <span className="font-medium">{iku.code}</span> -{" "}
                          {iku.name}
                        </Label>
                      </div>
                    ))
                  )}
                </div>
              )}
            />
            <FormError message={errors.ikuIds?.message} />
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <Controller
                name="isActive"
                control={control}
                render={({ field }) => (
                  <Checkbox
                    id="edit-isActive"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
              <Label
                htmlFor="edit-isActive"
                className="text-sm text-navy-700 font-normal cursor-pointer"
              >
                Tim aktif
              </Label>
            </div>
            <FormError message={errors.isActive?.message} />
          </div>

          {isError && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              Gagal mengubah tim. Silakan coba lagi.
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
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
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
