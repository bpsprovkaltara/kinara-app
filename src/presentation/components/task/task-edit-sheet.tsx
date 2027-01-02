"use client";

/**
 * Komponen: TaskEditSheet
 * Tanggung jawab: FormSheet untuk mengedit aktivitas yang sudah ada.
 * Menerima form methods dari TaskPage via props — semua logika submit,
 * reset, dan mutation tetap di page. Komponen ini murni presentational.
 */

import { Loader2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { Controller, type UseFormReturn } from "react-hook-form";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { Textarea } from "@/presentation/components/registry-ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { FormError } from "@/presentation/components/ui/form-error";
import { DateField } from "@/presentation/components/shared/date-field";
import { FormSheet } from "@/presentation/components/shared/form-sheet";
import type { UpdateAktivitasInput } from "@/shared/validations/aktivitas.validation";

const JENIS_OPTIONS = [
  { value: "LAPORAN", label: "Laporan" },
  { value: "PRESENTASI", label: "Presentasi" },
  { value: "RAPAT_KOORDINASI", label: "Rapat / Koordinasi" },
  { value: "DOKUMEN_ADMINISTRASI", label: "Dokumen / Administrasi" },
  { value: "PENGAWASAN_LAPANGAN", label: "Pengawasan Lapangan" },
];

/** Opsi status yang tersedia untuk edit (bergantung pada status saat ini) */
export interface StatusOption {
  value: string;
  label: string;
}

export interface TaskEditSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /** Form methods dari react-hook-form (diinisialisasi di TaskPage) */
  editForm: UseFormReturn<UpdateAktivitasInput>;

  /** Handler submit yang sudah dibungkus handleSubmit dari page */
  onSubmit: (e: React.FormEvent) => void;

  /** Opsi status yang diizinkan (bergantung pada workflow status saat ini) */
  statusOptions: StatusOption[];

  /** Apakah mutation sedang berjalan */
  isPending: boolean;

  /** Apakah mutation gagal */
  isError: boolean;
}

/**
 * Sheet form untuk mengedit aktivitas.
 * Submit dilakukan via `<form onSubmit={onSubmit}>` — wiring handleSubmit ada di page.
 */
export function TaskEditSheet({
  open,
  onOpenChange,
  editForm,
  onSubmit,
  statusOptions,
  isPending,
  isError,
}: TaskEditSheetProps) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Edit Aktivitas"
      description="Ubah detail aktivitas"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form="edit-aktivitas-form"
            disabled={isPending}
          >
            {isPending && (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            )}
            Simpan Perubahan
          </Button>
        </>
      }
    >
      <form
        id="edit-aktivitas-form"
        onSubmit={onSubmit}
        className="space-y-4"
      >
        <div className="space-y-2">
          <Label htmlFor="edit-aktivitas-nama">
            Nama Aktivitas <span className="text-destructive">*</span>
          </Label>
          <Input id="edit-aktivitas-nama"
            {...editForm.register("name")}
            className={cn(editForm.formState.errors.name && "border-destructive")}
          />
          <FormError message={editForm.formState.errors.name?.message} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="edit-aktivitas-deskripsi">Deskripsi</Label>
          <Textarea id="edit-aktivitas-deskripsi" {...editForm.register("description")} rows={2} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="edit-aktivitas-status">Status</Label>
            <Controller
              name="status"
              control={editForm.control}
              render={({ field }: { field: any }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="edit-aktivitas-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-aktivitas-output">Output</Label>
            <Controller
              name="output"
              control={editForm.control}
              render={({ field }: { field: any }) => (
                <Select
                  value={field.value ?? "none"}
                  onValueChange={(v) =>
                    field.onChange(v === "none" ? null : v)
                  }
                >
                  <SelectTrigger id="edit-aktivitas-output">
                    <SelectValue placeholder="— Pilih —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Tidak ada —</SelectItem>
                    {JENIS_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Controller
            name="startDate"
            control={editForm.control}
            render={({ field }) => (
              <DateField
                id="edit-aktivitas-mulai"
                label="Mulai"
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <Controller
            name="dueDate"
            control={editForm.control}
            render={({ field }) => (
              <DateField
                id="edit-aktivitas-tenggat"
                label="Tenggat"
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="edit-aktivitas-jumlah-target">Jumlah Target</Label>
            <Input id="edit-aktivitas-jumlah-target"
              type="number"
              min={0}
              {...editForm.register("jumlahTarget", {
                setValueAs: (v: string) => (v === '' ? null : Number(v)),
              })}
              placeholder="0"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-aktivitas-satuan-target">Satuan Target</Label>
            <Controller
              name="satuanTarget"
              control={editForm.control}
              render={({ field }: { field: any }) => (
                <Select
                  value={field.value ?? "none"}
                  onValueChange={(v) =>
                    field.onChange(v === "none" ? null : v)
                  }
                >
                  <SelectTrigger id="edit-aktivitas-satuan-target">
                    <SelectValue placeholder="— Pilih —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Tidak ada —</SelectItem>
                    {["DOKUMEN", "KEGIATAN", "LAPORAN", "ORANG"].map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.charAt(0) + s.slice(1).toLowerCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>

        {isError && (
          <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
            Gagal mengubah aktivitas. Silakan coba lagi.
          </p>
        )}
      </form>
    </FormSheet>
  );
}
