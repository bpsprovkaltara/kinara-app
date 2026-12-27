"use client";

/**
 * Modul: Komponen: catat-aktivitas-sheet.tsx
 * Tanggung jawab: Form cepat "Catat aktivitas" di ponsel. Menyimpan aktivitas
 * belum tertaut (CTT-XXXX) lewat POST /api/v1/aktivitas; pegawai menautkannya ke
 * RK Anggota kemudian di versi web (Rekonsiliasi).
 */

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { Textarea } from "@/presentation/components/registry-ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/presentation/components/registry-ui/sheet";
import { DateField } from "@/presentation/components/shared/date-field";
import { useCreateAktivitas } from "@/presentation/hooks/use-aktivitas";
import {
  catatAktivitasSchema,
  toCreateCatatanPayload,
  type CatatAktivitasInput,
} from "@/shared/validations/catat-aktivitas.validation";

interface CatatAktivitasSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tanggal default `YYYY-MM-DD` (hari ini di perangkat). */
  defaultTanggal: string;
}

export function CatatAktivitasSheet({ open, onOpenChange, defaultTanggal }: CatatAktivitasSheetProps) {
  const createMutation = useCreateAktivitas();
  const form = useForm<CatatAktivitasInput>({
    resolver: zodResolver(catatAktivitasSchema),
    defaultValues: { name: "", description: "", tanggal: defaultTanggal },
  });
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = form;

  // Saat dibuka ulang, tanggal kembali ke hari ini (aplikasi bisa terbuka melewati tengah malam).
  useEffect(() => {
    if (open) reset({ name: "", description: "", tanggal: defaultTanggal });
  }, [open, defaultTanggal, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createMutation.mutateAsync(toCreateCatatanPayload(values));
      toast.success("Aktivitas tersimpan");
      onOpenChange(false);
    } catch (error) {
      // Isian tetap di form supaya bisa dikirim ulang saat sinyal membaik.
      const message = error instanceof Error ? error.message : "Gagal menyimpan aktivitas";
      toast.error(`Gagal menyimpan: ${message}`);
    }
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Catat aktivitas</SheetTitle>
          <SheetDescription>
            Tersimpan sebagai aktivitas belum tertaut. Tautkan ke RK Anggota nanti di versi web.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={onSubmit} className="flex flex-col gap-4 px-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="catat-name">Nama aktivitas</Label>
            <Input
              id="catat-name"
              autoComplete="off"
              placeholder="Contoh: Rapat koordinasi Sakernas"
              aria-invalid={errors.name ? true : undefined}
              {...register("name")}
            />
            {errors.name ? <p className="text-xs text-feedback-danger">{errors.name.message}</p> : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="catat-description">Keterangan (opsional)</Label>
            <Textarea id="catat-description" rows={3} {...register("description")} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Controller
              name="tanggal"
              control={control}
              render={({ field }) => (
                <DateField
                  id="catat-tanggal"
                  label="Tanggal"
                  value={field.value}
                  onChange={field.onChange}
                  invalid={!!errors.tanggal}
                  className="space-y-1.5"
                />
              )}
            />
            {errors.tanggal ? <p className="text-xs text-feedback-danger">{errors.tanggal.message}</p> : null}
          </div>

          <SheetFooter className="px-0">
            <Button type="submit" size="lg" disabled={createMutation.isPending}>
              {createMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Simpan
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
