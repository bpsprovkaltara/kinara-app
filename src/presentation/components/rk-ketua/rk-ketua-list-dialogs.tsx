"use client";

/**
 * Modul: Dialog CRUD /rk-ketua
 * Tanggung jawab: Dialog create/edit/delete RK Ketua milik halaman /rk-ketua
 * (dipisah dari rk-ketua-client.tsx agar tiap file ≤ max-lines; daftar IKU &
 * tim diterima sebagai props dari Server Component, mutasi sukses →
 * router.refresh(), migrasi 016 Task 7).
 */

import { useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import {
  CreateRKKetuaSchema,
  UpdateRKKetuaSchema,
  type CreateRKKetuaInput,
  type UpdateRKKetuaInput,
} from "@/shared/validations/rk-ketua.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Combobox } from "@/presentation/components/ui/combobox";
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
import {
  useCreateRKKetua,
  useUpdateRKKetua,
  useDeleteRKKetua,
  type RKKetua,
} from "@/presentation/hooks/use-rk-ketua";
import type { IKU } from "@/presentation/hooks/use-iku";
import type { Tim } from "@/presentation/hooks/use-tim";

const statusOptions = [
  { value: "DRAFT", label: "Draft", color: "bg-slate-400" },
  { value: "DIAJUKAN", label: "Diajukan", color: "bg-purple-500" },
  { value: "DISETUJUI", label: "Disetujui", color: "bg-emerald-500" },
  { value: "REVISI", label: "Revisi", color: "bg-orange-500" },
  { value: "FINAL", label: "Final", color: "bg-blue-500" },
];

// --- Create Dialog ---
export function CreateRKKetuaDialog({
  open,
  onOpenChange,
  ikuList,
  timList,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ikuList: IKU[];
  timList: Tim[];
}) {
  const router = useRouter();
  const createMutation = useCreateRKKetua();

  const ikuOptions = useMemo(
    () =>
      ikuList.map((iku) => ({
        value: iku.id,
        label: iku.code,
        description: iku.name,
      })),
    [ikuList],
  );

  const timOptions = useMemo(
    () => timList.map((tim) => ({ value: tim.id, label: tim.name })),
    [timList],
  );

  const form = useForm<z.input<typeof CreateRKKetuaSchema>, unknown, CreateRKKetuaInput>({
    resolver: zodResolver(CreateRKKetuaSchema),
    defaultValues: { status: "DRAFT", code: "" },
  });

  const selectedIkuId = form.watch("ikuId");

  // IKU yang terikat tim tertentu otomatis memilih timnya.
  const filteredTimOptions = useMemo(() => {
    if (!selectedIkuId) return timOptions;
    const selectedIku = ikuList.find((iku) => iku.id === selectedIkuId);
    if (!selectedIku?.timId) return timOptions;
    return timOptions.filter((tim) => tim.value === selectedIku.timId);
  }, [selectedIkuId, timOptions, ikuList]);

  useEffect(() => {
    if (selectedIkuId) {
      const selectedIku = ikuList.find((iku) => iku.id === selectedIkuId);
      form.setValue("timId", selectedIku?.timId ?? "");
    }
  }, [selectedIkuId, ikuList, form]);

  const onSubmit = form.handleSubmit((values) => {
    createMutation.mutate(
      {
        ...values,
        description: values.description || undefined,
      },
      {
        onSuccess: () => {
          form.reset();
          onOpenChange(false);
          router.refresh();
        },
      },
    );
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) form.reset();
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Tambah RK Ketua Baru</DialogTitle>
          <DialogDescription>
            Buat rencana kinerja ketua baru untuk IKU yang dipilih.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 py-2">
          <div>
            <Label className="text-navy-700 mb-1.5">IKU <span className="text-red-500">*</span></Label>
            <Controller
              name="ikuId"
              control={form.control}
              render={({ field }) => (
                <Combobox
                  options={ikuOptions}
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder="Pilih IKU..."
                  searchPlaceholder="Cari kode/nama IKU..."
                  className={cn("rounded-xl border-warm-200", form.formState.errors.ikuId && "border-red-400")}
                />
              )}
            />
            <FormError message={form.formState.errors.ikuId?.message} />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Tim <span className="text-red-500">*</span></Label>
            <Controller
              name="timId"
              control={form.control}
              render={({ field }) => (
                <Combobox
                  options={filteredTimOptions}
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder="Pilih tim..."
                  searchPlaceholder="Cari nama tim..."
                  className={cn("rounded-xl border-warm-200", form.formState.errors.timId && "border-red-400")}
                />
              )}
            />
            <FormError message={form.formState.errors.timId?.message} />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Kode <span className="text-navy-400">(opsional)</span></Label>
            <Input
              placeholder="Contoh: RKK-01"
              {...form.register("code")}
              className={cn("rounded-xl border-warm-200", form.formState.errors.code && "border-red-400")}
            />
            <FormError message={form.formState.errors.code?.message} />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Nama <span className="text-red-500">*</span></Label>
            <Input
              placeholder="Nama rencana kinerja ketua"
              {...form.register("name")}
              className={cn("rounded-xl border-warm-200", form.formState.errors.name && "border-red-400")}
            />
            <FormError message={form.formState.errors.name?.message} />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat (opsional)"
              {...form.register("description")}
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
            />
            <FormError message={form.formState.errors.description?.message} />
          </div>

          {createMutation.isError && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              Gagal membuat RK Ketua. Silakan coba lagi.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// --- Edit Dialog ---
export function EditRKKetuaDialog({
  item,
  open,
  onOpenChange,
  canApprove,
}: {
  item: RKKetua | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canApprove: boolean;
}) {
  const router = useRouter();
  const updateMutation = useUpdateRKKetua();

  // Hanya PPK yang berwenang menyetujui atau meminta revisi RK Ketua
  const filteredStatusOptions = useMemo(() => {
    if (canApprove) return statusOptions;
    return statusOptions.filter(
      (opt) => opt.value === "DRAFT" || opt.value === "DIAJUKAN",
    );
  }, [canApprove]);

  const form = useForm<z.input<typeof UpdateRKKetuaSchema>, unknown, UpdateRKKetuaInput>({
    resolver: zodResolver(UpdateRKKetuaSchema),
  });

  // Sync form ketika item berubah
  useEffect(() => {
    if (item && open) {
      form.reset({
        name: item.name,
        description: item.description ?? "",
        status: item.status as any,
      });
    }
  }, [item, open, form]);

  const onSubmit = form.handleSubmit((values) => {
    if (!item) return;
    updateMutation.mutate(
      {
        id: item.id,
        ...values,
        description: values.description || undefined,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          router.refresh();
        },
      },
    );
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit RK Ketua</DialogTitle>
          <DialogDescription>
            Perbarui data rencana kinerja ketua.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 py-2">
          {item && (
            <div className="rounded-lg bg-warm-50 px-4 py-3 text-sm text-navy-600 space-y-1">
              <p>
                <span className="font-medium">Kode:</span> {item.code}
              </p>
              <p>
                <span className="font-medium">IKU:</span> {item.iku?.name ?? item.ikuId}
              </p>
              <p>
                <span className="font-medium">Tim:</span> {item.tim?.name ?? item.timId}
              </p>
            </div>
          )}
          <div>
            <Label className="text-navy-700 mb-1.5">Nama <span className="text-red-500">*</span></Label>
            <Input
              placeholder="Nama rencana kinerja ketua"
              {...form.register("name")}
              className={cn("rounded-xl border-warm-200", form.formState.errors.name && "border-red-400")}
            />
            <FormError message={form.formState.errors.name?.message} />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi singkat (opsional)"
              {...form.register("description")}
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
            />
            <FormError message={form.formState.errors.description?.message} />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Status</Label>
            <Controller
              name="status"
              control={form.control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="rounded-xl border-warm-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredStatusOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        <div className="flex items-center gap-2">
                          <div className={cn("h-2 w-2 rounded-full", opt.color)} />
                          <span>{opt.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FormError message={form.formState.errors.status?.message} />
          </div>

          {updateMutation.isError && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              Gagal mengubah RK Ketua. Silakan coba lagi.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// --- Delete Confirmation Dialog ---
export function DeleteRKKetuaDialog({
  item,
  open,
  onOpenChange,
}: {
  item: RKKetua | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const deleteMutation = useDeleteRKKetua();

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
          <DialogTitle>Hapus RK Ketua</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus rencana kinerja ketua ini? Tindakan ini dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>
        {item && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 space-y-1">
            <p className="font-medium">{item.code} - {item.name}</p>
            {item.tim?.name && <p className="text-red-600">Tim: {item.tim.name}</p>}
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
            {deleteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Hapus
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
