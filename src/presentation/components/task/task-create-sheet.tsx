"use client";

/**
 * Komponen: TaskCreateSheet
 * Tanggung jawab: FormSheet untuk membuat aktivitas baru.
 * Menerima form methods dari TaskPage via props — semua logika submit,
 * reset, dan mutation tetap di page. Komponen ini murni presentational.
 */

import { Loader2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { Controller, type UseFormReturn } from "react-hook-form";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Checkbox } from "@/presentation/components/registry-ui/checkbox";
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
import { KegiatanRKASelector } from "./kegiatan-rka-selector";
import type { CreateAktivitasInput } from "@/shared/validations/aktivitas.validation";

const MUTABLE_STATUS_OPTIONS = [
  { value: "TODO", label: "To Do" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "REVISI", label: "Revisi" },
  { value: "BLOCKED", label: "Blocked" },
];

const JENIS_OPTIONS = [
  { value: "LAPORAN", label: "Laporan" },
  { value: "PRESENTASI", label: "Presentasi" },
  { value: "RAPAT_KOORDINASI", label: "Rapat / Koordinasi" },
  { value: "DOKUMEN_ADMINISTRASI", label: "Dokumen / Administrasi" },
  { value: "PENGAWASAN_LAPANGAN", label: "Pengawasan Lapangan" },
];

/** Opsi kegiatan untuk dropdown dalam form create */
export interface KegiatanItemOption {
  id: string;
  code: string;
  name: string;
}

export interface TaskCreateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /** Form methods dari react-hook-form (diinisialisasi di TaskPage) */
  createForm: UseFormReturn<CreateAktivitasInput>;

  /** Handler submit yang sudah dibungkus handleSubmit dari page */
  onSubmit: (e: React.FormEvent) => void;

  /** Daftar kegiatan untuk dropdown */
  kegiatanList: KegiatanItemOption[];

  /** ID kegiatan yang sedang dipilih di form (state di page) */
  selectedKegiatanId: string;

  /** Callback saat kegiatan dipilih — perlu reset rkAnggotaId juga */
  onKegiatanChange: (v: string) => void;

  /** Apakah mutation sedang berjalan */
  isPending: boolean;

  /** Apakah mutation gagal */
  isError: boolean;

  /** Pilihan RK di SKP untuk mode catatan; kosong bila tidak tersedia. */
  rkField?: React.ReactNode;

  /** Mode catatan tanpa RK (M2): Kegiatan & RK Anggota tidak dipilih. */
  catatSaja: boolean;
  onCatatSajaChange: (v: boolean) => void;
}

/**
 * Sheet form untuk membuat aktivitas baru.
 * Submit dilakukan via `<form onSubmit={onSubmit}>` — wiring handleSubmit ada di page.
 */
export function TaskCreateSheet({
  open,
  onOpenChange,
  createForm,
  onSubmit,
  kegiatanList,
  selectedKegiatanId,
  onKegiatanChange,
  isPending,
  isError,
  rkField,
  catatSaja,
  onCatatSajaChange,
}: TaskCreateSheetProps) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Tambah Aktivitas"
      description="Pilih kegiatan dan RK Anggota, atau catat saja tanpa RK tim."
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
            form="create-aktivitas-form"
            disabled={isPending || (!catatSaja && !selectedKegiatanId)}
          >
            {isPending && (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            )}
            Simpan
          </Button>
        </>
      }
    >
      <form
        id="create-aktivitas-form"
        onSubmit={onSubmit}
        className="space-y-4"
      >
        <div className="flex items-start gap-2 rounded-lg border border-border p-3">
          <Checkbox
            id="catat-saja"
            checked={catatSaja}
            onCheckedChange={(v) => onCatatSajaChange(v === true)}
          />
          <div className="space-y-0.5">
            <Label htmlFor="catat-saja">Belum ditautkan — catat saja</Label>
            <p className="text-xs text-muted-foreground">
              Aktivitas disimpan sebagai catatan dan dapat ditautkan ke RK nanti.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="aktivitas-kegiatan">
            Kegiatan {!catatSaja && <span className="text-destructive">*</span>}
          </Label>
          <Select
            value={selectedKegiatanId}
            onValueChange={onKegiatanChange}
            disabled={catatSaja}
          >
            <SelectTrigger id="aktivitas-kegiatan">
              <SelectValue placeholder="Pilih Kegiatan" />
            </SelectTrigger>
            <SelectContent>
              {kegiatanList.map((k: any) => (
                <SelectItem key={k.id} value={k.id}>
                  {k.code} — {k.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {!catatSaja && selectedKegiatanId && (
          <div className="space-y-2">
            <Label>
              RK Anggota <span className="text-destructive">*</span>
            </Label>
            <Controller
              name="rkAnggotaId"
              control={createForm.control}
              render={({ field }: { field: any }) => (
                <KegiatanRKASelector
                  kegiatanId={selectedKegiatanId}
                  value={field.value}
                  onChange={field.onChange}
                  error={
                    createForm.formState.errors.rkAnggotaId?.message
                  }
                />
              )}
            />
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="aktivitas-nama">
            Nama Aktivitas <span className="text-destructive">*</span>
          </Label>
          <Input id="aktivitas-nama"
            {...createForm.register("name")}
            placeholder="Nama aktivitas"
            className={cn(
              createForm.formState.errors.name && "border-destructive",
            )}
          />
          <FormError message={createForm.formState.errors.name?.message} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="aktivitas-deskripsi">Deskripsi</Label>
          <Textarea id="aktivitas-deskripsi"
            {...createForm.register("description")}
            placeholder="Opsional"
            rows={2}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="aktivitas-status">Status</Label>
            <Controller
              name="status"
              control={createForm.control}
              render={({ field }: { field: any }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="aktivitas-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MUTABLE_STATUS_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <Controller
            name="dueDate"
            control={createForm.control}
            render={({ field }) => (
              <DateField
                id="aktivitas-tenggat"
                label="Tenggat"
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>

        {catatSaja && rkField}

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="aktivitas-output">Output</Label>
            <Controller
              name="output"
              control={createForm.control}
              render={({ field }: { field: any }) => (
                <Select
                  value={field.value ?? "none"}
                  onValueChange={(v) =>
                    field.onChange(v === "none" ? undefined : v)
                  }
                >
                  <SelectTrigger id="aktivitas-output">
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
          <div className="space-y-2">
            <Label htmlFor="aktivitas-jumlah-target">Jumlah Target</Label>
            <Input id="aktivitas-jumlah-target"
              type="number"
              min={0}
              {...createForm.register("jumlahTarget")}
              placeholder="0"
            />
          </div>
        </div>

        {isError && (
          <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
            {catatSaja ? "Gagal mencatat aktivitas." : "Gagal membuat aktivitas. Pastikan RK Anggota sudah dipilih."}
          </p>
        )}
      </form>
    </FormSheet>
  );
}
