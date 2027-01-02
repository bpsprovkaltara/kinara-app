"use client";

/**
 * Modul: Komponen: kegiatan-form-sheet.tsx
 * Tanggung jawab: Satu form tambah/edit Kegiatan di drawer (Drawer M, 576px) untuk
 * halaman /kegiatan dan detail proyek. Memuat datanya sendiri, menyimpan lewat hook
 * React Query, dan bertanya dulu sebelum isian yang belum disimpan dibuang.
 */

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Controller, useForm, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KegiatanRkAnggotaList } from "@/presentation/components/kegiatan/kegiatan-rk-anggota-list";
import { Button } from "@/presentation/components/registry-ui/button";
import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { Textarea } from "@/presentation/components/registry-ui/textarea";
import { DateField } from "@/presentation/components/shared/date-field";
import { FormSheet } from "@/presentation/components/shared/form-sheet";
import { FormError } from "@/presentation/components/ui/form-error";
import { useCreateKegiatan, useUpdateKegiatan } from "@/presentation/hooks/use-kegiatan";
import { KegiatanFormSchema, type KegiatanFormInput } from "@/shared/validations/kegiatan.validation";

const FORM_ID = "kegiatan-form";

/** Kegiatan yang diedit, seperti yang dikembalikan API daftar. */
export interface KegiatanFormRecord {
  id: string;
  proyekId: string;
  name: string;
  description?: string | null;
  lokasi?: string | null;
  output?: string | null;
  metode?: string | null;
  catatan?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}

interface KegiatanFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Kegiatan yang diedit; null = tambah baru. */
  kegiatan: KegiatanFormRecord | null;
  /** Proyek awal saat menambah; "" bila belum dipilih. */
  proyekId: string;
  /**
   * `list` (/kegiatan): pilih proyek saat menambah, RK Anggota dari aktivitas saat edit.
   * `project` (detail proyek): proyeknya sudah pasti.
   */
  context: "list" | "project";
  /** Pilihan proyek, hanya untuk `list`. */
  proyekList?: { id: string; code: string; name: string }[];
}

function toFormValues(kegiatan: KegiatanFormRecord | null, proyekId: string): KegiatanFormInput {
  return {
    proyekId: kegiatan?.proyekId ?? proyekId,
    name: kegiatan?.name ?? "",
    description: kegiatan?.description ?? "",
    lokasi: kegiatan?.lokasi ?? "",
    output: kegiatan?.output ?? "",
    metode: kegiatan?.metode ?? "",
    catatan: kegiatan?.catatan ?? "",
    startDate: kegiatan?.startDate?.split("T")[0] ?? "",
    endDate: kegiatan?.endDate?.split("T")[0] ?? "",
  };
}

/** Komponen: KegiatanFormSheet. */
export function KegiatanFormSheet({
  open,
  onOpenChange,
  kegiatan,
  proyekId,
  context,
  proyekList = [],
}: KegiatanFormSheetProps) {
  const isEdit = kegiatan !== null;
  const [askDiscard, setAskDiscard] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, dirtyFields, isDirty, isSubmitting },
  } = useForm<KegiatanFormInput>({
    resolver: zodResolver(KegiatanFormSchema),
    defaultValues: toFormValues(kegiatan, proyekId),
  });

  useEffect(() => {
    if (!open) return;
    reset(toFormValues(kegiatan, proyekId));
    setSaveFailed(false);
  }, [open, kegiatan, proyekId, reset]);

  const createMutation = useCreateKegiatan();
  const updateMutation = useUpdateKegiatan();

  /** Klik di luar, Esc, tombol X, dan Batal semuanya lewat sini. */
  function requestClose() {
    if (isDirty) setAskDiscard(true);
    else onOpenChange(false);
  }

  async function create(values: KegiatanFormInput) {
    await createMutation.mutateAsync({
      proyekId: values.proyekId,
      name: values.name,
      description: values.description || undefined,
      lokasi: values.lokasi || undefined,
      output: values.output || undefined,
      metode: values.metode || undefined,
      catatan: values.catatan || undefined,
      startDate: values.startDate || undefined,
      endDate: values.endDate || undefined,
    });
  }

  async function update(id: string, values: KegiatanFormInput) {
    // null, bukan undefined: isian yang dikosongkan ikut terhapus di server.
    await updateMutation.mutateAsync({
      id,
      name: values.name,
      description: values.description || null,
      ...(context === "project" || dirtyFields.lokasi ? { lokasi: values.lokasi || null } : {}),
      ...(context === "project" || dirtyFields.output ? { output: values.output || null } : {}),
      ...(context === "project" || dirtyFields.metode ? { metode: values.metode || null } : {}),
      ...(context === "project" || dirtyFields.catatan ? { catatan: values.catatan || null } : {}),
      startDate: values.startDate || null,
      endDate: values.endDate || null,
    });
  }

  const onSubmit = handleSubmit(async (values) => {
    setSaveFailed(false);
    try {
      if (kegiatan) await update(kegiatan.id, values);
      else await create(values);
      onOpenChange(false);
    } catch {
      setSaveFailed(true);
    }
  });

  const form = (
    <form id={FORM_ID} onSubmit={onSubmit} className="space-y-4" noValidate>
      {context === "list" && !isEdit ? (
        <div className="space-y-2">
          <Label>
            Proyek <span className="text-destructive">*</span>
          </Label>
          <Controller
            name="proyekId"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger aria-label="Proyek" aria-invalid={errors.proyekId ? true : undefined}>
                  <SelectValue placeholder="Pilih proyek" />
                </SelectTrigger>
                <SelectContent>
                  {proyekList.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FormError message={errors.proyekId?.message} />
        </div>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="kegiatan-name">
          Nama Kegiatan <span className="text-destructive">*</span>
        </Label>
        <Input
          id="kegiatan-name"
          placeholder="Nama kegiatan"
          aria-invalid={errors.name ? true : undefined}
          {...register("name")}
        />
        <FormError message={errors.name?.message} />
      </div>

      <TextField name="description" label="Deskripsi" placeholder="Deskripsi singkat" register={register} errors={errors} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Controller
          name="startDate"
          control={control}
          render={({ field }) => (
            <DateField id="kegiatan-mulai" label="Mulai" value={field.value} onChange={field.onChange} />
          )}
        />
        <Controller
          name="endDate"
          control={control}
          render={({ field }) => (
            <DateField id="kegiatan-selesai" label="Selesai" value={field.value} onChange={field.onChange} />
          )}
        />
      </div>

      <div className="space-y-4 border-t border-border pt-4" role="group" aria-labelledby="kegiatan-pelaksanaan">
        <p id="kegiatan-pelaksanaan" className="text-sm font-semibold text-content-primary">Pelaksanaan</p>
        <div className="space-y-2">
          <Label htmlFor="kegiatan-lokasi">Lokasi</Label>
          <Input id="kegiatan-lokasi" {...register("lokasi")} />
          <FormError message={errors.lokasi?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="kegiatan-output">Output</Label>
          <Input id="kegiatan-output" {...register("output")} />
          <FormError message={errors.output?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="kegiatan-metode">Metode</Label>
          <Input id="kegiatan-metode" {...register("metode")} />
          <FormError message={errors.metode?.message} />
        </div>
        <TextField name="catatan" label="Catatan" register={register} errors={errors} />
      </div>

      {context === "list" && kegiatan ? <KegiatanRkAnggotaList kegiatanId={kegiatan.id} /> : null}

      <FormError message={saveFailed ? "Kegiatan gagal disimpan. Silakan coba lagi." : undefined} />
    </form>
  );

  return (
    <>
      <FormSheet
        open={open}
        onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}
        title={isEdit ? "Edit Kegiatan" : "Tambah Kegiatan"}
        description={
          isEdit
            ? undefined
            : context === "list"
              ? "Buat kegiatan baru untuk salah satu proyek. Bahan bisa dilampirkan setelah kegiatan disimpan."
              : "Tambahkan kegiatan baru untuk proyek ini. Bahan bisa dilampirkan setelah kegiatan disimpan."
        }
        className="sm:max-w-xl lg:max-w-xl"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={requestClose}>
              Batal
            </Button>
            <Button type="submit" form={FORM_ID} disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEdit ? "Simpan" : "Tambah"}
            </Button>
          </div>
        }
      >
        {form}
      </FormSheet>

      <ConfirmDialog
        open={askDiscard}
        onOpenChange={setAskDiscard}
        title="Buang isian?"
        description="Isian yang belum disimpan akan hilang."
        confirmLabel="Buang"
        cancelLabel="Lanjut mengisi"
        variant="destructive"
        showReason={false}
        onConfirm={() => onOpenChange(false)}
      />
    </>
  );
}

function TextField({
  name,
  label,
  placeholder,
  register,
  errors,
}: {
  name: "description" | "catatan";
  label: string;
  placeholder?: string;
  register: UseFormRegister<KegiatanFormInput>;
  errors: FieldErrors<KegiatanFormInput>;
}) {
  const id = `kegiatan-${name}`;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} rows={3} placeholder={placeholder} {...register(name)} />
      <FormError message={errors[name]?.message} />
    </div>
  );
}
