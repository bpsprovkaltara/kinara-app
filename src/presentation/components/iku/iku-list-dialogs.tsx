"use client";

/**
 * Modul: Dialog CRUD IKU (dipisah agar page component tetap ringkas).
 * Tanggung jawab: Form create/edit/delete IKU + validasi Zod; daftar tim &
 * periode dari props Server Component; auto-select periode aktif; mutasi
 * via hook React Query lalu router.refresh() (migrasi 016 Task 7).
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";

import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { FormError } from "@/presentation/components/ui/form-error";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CreateIKUSchema,
  UpdateIKUSchema,
  type CreateIKUInput,
  type UpdateIKUInput,
} from "@/shared/validations/iku.validation";
import {
  useCreateIKU,
  useUpdateIKU,
  useDeleteIKU,
  type IKU,
} from "@/presentation/hooks/use-iku";
import type { Tim } from "@/presentation/hooks/use-tim";
import type { PeriodeKinerja } from "@/presentation/hooks/use-periode";

interface IKUDialogProps {
  timList: Tim[];
  periodeList: PeriodeKinerja[];
}

// --- Create Dialog ---
export function CreateIKUDialog({
  open,
  onOpenChange,
  timList,
  periodeList,
}: IKUDialogProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const createMutation = useCreateIKU();

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CreateIKUInput>({
    resolver: zodResolver(CreateIKUSchema),
    defaultValues: {
      code: "",
      name: "",
      description: "",
      timId: null,
      target: 0,
      periodeId: "",
    },
  });

  const [errorMessage, setErrorMessage] = useState("");

  // Auto-select active period on mount
  useEffect(() => {
    if (open && periodeList.length > 0) {
      const activePeriode = periodeList.find((p) => p.isActive);
      if (activePeriode) {
        setValue("periodeId", activePeriode.id);
      } else if (periodeList.length > 0) {
        setValue("periodeId", periodeList[0].id);
      }
    }
  }, [periodeList, open, setValue]);

  const onSubmit = (values: CreateIKUInput) => {
    setErrorMessage("");

    const payload = {
      ...values,
      code: values.code?.trim() || undefined,
      timId: values.timId && values.timId !== "none" ? values.timId : undefined,
    };

    createMutation.mutate(payload as never, {
      onSuccess: () => {
        reset();
        onOpenChange(false);
        router.refresh();
      },
      onError: (error: Error) => {
        setErrorMessage(error?.message || "Terjadi kesalahan saat membuat IKU");
      },
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) reset();
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-2xl rounded-2xl p-4 sm:p-6 overflow-y-auto max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Tambah IKU Baru</DialogTitle>
          <DialogDescription>
            Buat Indikator Kinerja Utama baru untuk periode aktif.
          </DialogDescription>
        </DialogHeader>
        {errorMessage && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
            <p className="font-medium">Error:</p>
            <p>{errorMessage}</p>
          </div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">
                Kode <span className="text-navy-400">(opsional)</span>
              </Label>
              <Input
                placeholder="Auto-generated (misal: IKU-01)"
                {...register("code")}
                className={cn("rounded-xl border-warm-200", errors.code && "border-red-400")}
              />
              <FormError message={errors.code?.message} />
              <p className="text-xs text-navy-400 mt-1">
                Kosongkan untuk generate otomatis.
              </p>
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Target (%)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                placeholder="0-100"
                {...register("target", { valueAsNumber: true })}
                className={cn("rounded-xl border-warm-200", errors.target && "border-red-400")}
              />
              <FormError message={errors.target?.message} />
              <p className="text-xs text-navy-400 mt-1">
                Target pencapaian 0-100%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">
                Tahun / Periode <span className="text-red-500">*</span>
              </Label>
              <Controller
                name="periodeId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className={cn("rounded-xl border-warm-200", errors.periodeId && "border-red-400")}>
                      <SelectValue placeholder="Pilih periode..." />
                    </SelectTrigger>
                    <SelectContent>
                      {periodeList.map((periode) => (
                        <SelectItem key={periode.id} value={periode.id}>
                          {periode.name} {periode.isActive && "(Aktif)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={errors.periodeId?.message} />
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Tim (Opsional)</Label>
              <Controller
                name="timId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || "none"} onValueChange={field.onChange}>
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue placeholder="Pilih tim (opsional)..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Tidak ada tim</SelectItem>
                      {timList.map((tim) => (
                        <SelectItem key={tim.id} value={tim.id}>
                          {tim.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={errors.timId?.message} />
            </div>
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Nama</Label>
            <Input
              placeholder="Nama indikator kinerja utama"
              {...register("name")}
              className={cn("rounded-xl border-warm-200", errors.name && "border-red-400")}
            />
            <FormError message={errors.name?.message} />
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat (opsional)"
              {...register("description")}
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
            />
            <FormError message={errors.description?.message} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// --- Edit Dialog ---
export function EditIKUDialog({
  item,
  open,
  onOpenChange,
  timList,
}: {
  item: IKU | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timList: Tim[];
}) {
  const router = useRouter();
  const updateMutation = useUpdateIKU();

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<UpdateIKUInput>({
    resolver: zodResolver(UpdateIKUSchema),
  });

  // Sync form when item changes
  useEffect(() => {
    if (item && open) {
      reset({
        name: item.name,
        description: item.description ?? "",
        timId: (item.timId ?? "none") as never,
        target: item.target,
        code: item.code,
      });
    }
  }, [item, open, reset]);

  const onSubmit = (values: UpdateIKUInput) => {
    if (!item) return;

    updateMutation.mutate(
      {
        id: item.id,
        ...values,
        timId: values.timId && values.timId !== "none" ? values.timId : null,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          router.refresh();
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl rounded-2xl p-4 sm:p-6 overflow-y-auto max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Edit IKU</DialogTitle>
          <DialogDescription>
            Perbarui data indikator kinerja utama.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          {item && (
            <div className="rounded-lg bg-warm-50 px-4 py-3 text-sm text-navy-600 space-y-1">
              <p>
                <span className="font-medium">Kode:</span> {item.code}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">Target (%)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                placeholder="0-100"
                {...register("target", { valueAsNumber: true })}
                className={cn("rounded-xl border-warm-200", errors.target && "border-red-400")}
              />
              <FormError message={errors.target?.message} />
              <p className="text-xs text-navy-400 mt-1">
                Target pencapaian 0-100%
              </p>
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Tim (Opsional)</Label>
              <Controller
                name="timId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || "none"} onValueChange={field.onChange}>
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue placeholder="Pilih tim (opsional)..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Tidak ada tim</SelectItem>
                      {timList.map((tim) => (
                        <SelectItem key={tim.id} value={tim.id}>
                          {tim.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={errors.timId?.message} />
            </div>
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Nama</Label>
            <Input
              placeholder="Nama indikator kinerja utama"
              {...register("name")}
              className={cn("rounded-xl border-warm-200", errors.name && "border-red-400")}
            />
            <FormError message={errors.name?.message} />
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat (opsional)"
              {...register("description")}
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
            />
            <FormError message={errors.description?.message} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Simpan Perubahan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// --- Delete Confirmation Dialog ---
export function DeleteIKUDialog({
  item,
  open,
  onOpenChange,
}: {
  item: IKU | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const deleteMutation = useDeleteIKU();

  const handleDelete = () => {
    if (!item) return;
    deleteMutation.mutate(item.id, {
      onSuccess: () => {
        onOpenChange(false);
        router.refresh();
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Hapus IKU</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus indikator kinerja utama ini?
            Tindakan ini dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>
        {item && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 space-y-1">
            <p className="font-medium">
              {item.code} - {item.name}
            </p>
            {item.tim?.name && (
              <p className="text-red-600">Tim: {item.tim.name}</p>
            )}
            <p className="text-red-600">Target: {item.target}%</p>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Hapus
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
