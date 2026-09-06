"use client";

/**
 * Modul: Dialog CRUD /rk-anggota
 * Tanggung jawab: Dialog create/edit/delete RK Anggota milai halaman
 * /rk-anggota (dipisah dari rk-anggota-client.tsx agar tiap file ≤
 * max-lines); opsi status mengikuti kewenangan (admin/atasan atau ketua tim
 * proyek terpilih — keanggotaan tim di-fetch via hook klien karena bergantung
 * pilihan proyek); daftar proyek diterima sebagai props dari Server
 * Component; mutasi sukses → router.refresh() (migrasi 016 Task 7).
 */

import { useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import {
  CreateRKAnggotaSchema,
  UpdateRKAnggotaSchema,
  type CreateRKAnggotaInput,
  type UpdateRKAnggotaInput,
} from "@/shared/validations/rk-anggota.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Textarea } from "@/presentation/components/ui/textarea";
import { MultiSelectCombobox } from "@/presentation/components/shared/multi-select-combobox";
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
  useCreateRKAnggota,
  useUpdateRKAnggota,
  useDeleteRKAnggota,
} from "@/presentation/hooks/use-rk-anggota";
import { useAnggotaTimList } from "@/presentation/hooks/use-tim";
import type { Proyek } from "@/presentation/hooks/use-proyek";

const statusOptions = [
  { value: "DRAFT", label: "Draft" },
  { value: "DIAJUKAN", label: "Diajukan" },
  { value: "DISETUJUI", label: "Disetujui" },
  { value: "REVISI", label: "Revisi" },
  { value: "FINAL", label: "Final" },
];

// Tim yang memilikai proyek (proyek → rkKetua → tim) untuk membatasi
// pilihan pegawai pada anggota tim tersebut.
function timOfProyek(proyekList: Proyek[], proyekId: string): string {
  const proyek = proyekList.find((p: any) => p.id === proyekId) as any;
  return proyek?.rkKetua?.tim?.id || "";
}

// --- Create Dialog ---
export function CreateRKAnggotaDialog({
  open,
  onOpenChange,
  proyekList,
  initialProyekId,
  defaultPegawaiIds,
  userPegawaiId,
  isAdmin,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proyekList: Proyek[];
  /** Filter proyek aktif menjadi nilai awal form — paritas halaman lama. */
  initialProyekId: string;
  /** Pegawai session sebagai pilihan awal anggota — paritas halaman lama. */
  defaultPegawaiIds: string[];
  userPegawaiId: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const createMutation = useCreateRKAnggota();

  const form = useForm<z.input<typeof CreateRKAnggotaSchema>, unknown, CreateRKAnggotaInput>({
    resolver: zodResolver(CreateRKAnggotaSchema),
    defaultValues: { status: "DRAFT", code: "", pegawaiIds: [] },
  });

  // Reset form setiap dibuka — paritas handleCreate halaman lama.
  useEffect(() => {
    if (open) {
      form.reset({
        status: "DRAFT",
        code: "",
        proyekId: (initialProyekId !== "all" ? initialProyekId : "") as any,
        pegawaiIds: defaultPegawaiIds,
      });
    }
  }, [open, initialProyekId, defaultPegawaiIds, form]);

  const createProyekId = form.watch("proyekId");
  const createTimId = useMemo(
    () => timOfProyek(proyekList, createProyekId || ""),
    [proyekList, createProyekId],
  );
  const { data: createAnggotaRes } = useAnggotaTimList(createTimId);
  const createAnggotaList = useMemo(
    () => createAnggotaRes?.data ?? [],
    [createAnggotaRes?.data],
  );

  const createPegawaiList = useMemo(() => {
    if (!createTimId) return [];
    return createAnggotaList.map((a: any) => ({
      id: a.pegawai?.id || a.pegawaiId,
      namaLengkap: a.pegawai?.namaLengkap || "?",
      jabatan: a.pegawai?.jabatan || "",
    }));
  }, [createTimId, createAnggotaList]);

  // Buang pilihan pegawai yang tidak lagi ada di daftar anggota tim.
  useEffect(() => {
    const currentPegawaiIds = form.getValues("pegawaiIds") || [];
    const validIds = currentPegawaiIds.filter((id) =>
      createPegawaiList.some((p) => p.id === id),
    );
    if (validIds.length !== currentPegawaiIds.length) {
      form.setValue("pegawaiIds", validIds);
    }
  }, [createPegawaiList, form]);

  // Ketua tim proyek terpilih boleh menyetujui/merevisi.
  const isCreateKetua = useMemo(() => {
    return createAnggotaList.some(
      (a: any) => a.pegawaiId === userPegawaiId && a.isKetua === true,
    );
  }, [createAnggotaList, userPegawaiId]);

  const canApproveCreate = isAdmin || isCreateKetua;

  const createStatusOptions = useMemo(() => {
    if (canApproveCreate) return statusOptions;
    return statusOptions.filter(
      (opt) => opt.value !== "DISETUJUI" && opt.value !== "REVISI",
    );
  }, [canApproveCreate]);

  const submitCreate = form.handleSubmit(async (values) => {
    try {
      await createMutation.mutateAsync({
        ...values,
        description: values.description || undefined,
      });
      onOpenChange(false);
      form.reset();
      router.refresh();
    } catch {
      // Handled by createMutation state
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tambah RK Anggota</DialogTitle>
          <DialogDescription>
            Tambahkan Rencana Kinerja Anggota baru
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submitCreate} className="space-y-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>
                Proyek <span className="text-red-500">*</span>
              </Label>
              <Controller
                name="proyekId"
                control={form.control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className={cn(form.formState.errors.proyekId && "border-red-400")}>
                      <SelectValue placeholder="Pilih Proyek" />
                    </SelectTrigger>
                    <SelectContent>
                      {proyekList.map((proyek: any) => (
                        <SelectItem key={proyek.id} value={proyek.id}>
                          {proyek.code} - {proyek.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={form.formState.errors.proyekId?.message} />
            </div>
            <div className="space-y-2">
              <Label>
                Pegawai <span className="text-red-500">*</span>
              </Label>
              <Controller
                name="pegawaiIds"
                control={form.control}
                render={({ field }) => (
                  <MultiSelectCombobox
                    options={createPegawaiList.map((p: any) => ({
                      value: p.id,
                      label: p.namaLengkap,
                      description: p.jabatan,
                    }))}
                    value={Array.isArray(field.value) ? field.value : []}
                    onChange={(val) => field.onChange(val)}
                    placeholder={createProyekId ? "Pilih Pegawai (bisa lebih dari satu)" : "Pilih Proyek terlebih dahulu"}
                    disabled={!createProyekId}
                    className={cn(form.formState.errors.pegawaiIds && "border-red-400")}
                  />
                )}
              />
              <FormError message={form.formState.errors.pegawaiIds?.message as string | undefined} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>
                Code <span className="text-navy-400">(opsional)</span>
              </Label>
              <Input
                {...form.register("code")}
                placeholder="Auto-generated (misal: RKA-01)"
                className={cn(form.formState.errors.code && "border-red-400")}
              />
              <FormError message={form.formState.errors.code?.message} />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Controller
                name="status"
                control={form.control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {createStatusOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={form.formState.errors.status?.message} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>
              Nama RK <span className="text-red-500">*</span>
            </Label>
            <Input
              {...form.register("name")}
              placeholder="Nama Rencana Kinerja"
              className={cn(form.formState.errors.name && "border-red-400")}
            />
            <FormError message={form.formState.errors.name?.message} />
          </div>
          <div className="space-y-2">
            <Label>Deskripsi</Label>
            <Textarea
              {...form.register("description")}
              placeholder="Deskripsi RK (opsional)"
              rows={3}
            />
            <FormError message={form.formState.errors.description?.message} />
          </div>

          {createMutation.isError && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              Gagal membuat RK Anggota. Silakan coba lagi.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// --- Edit Dialog ---
export function EditRKAnggotaDialog({
  item,
  open,
  onOpenChange,
  proyekList,
  userPegawaiId,
  isAdmin,
}: {
  item: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proyekList: Proyek[];
  userPegawaiId: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const updateMutation = useUpdateRKAnggota();

  const form = useForm<z.input<typeof UpdateRKAnggotaSchema>, unknown, UpdateRKAnggotaInput>({
    resolver: zodResolver(UpdateRKAnggotaSchema),
  });

  // Sync form ketika item berubah — paritas handleEdit halaman lama.
  useEffect(() => {
    if (item && open) {
      form.reset({
        code: item.code || "",
        name: item.name || "",
        description: item.description || "",
        status: item.status || "DRAFT",
      });
    }
  }, [item, open, form]);

  const editTimId = useMemo(
    () => (item ? timOfProyek(proyekList, item.proyekId || "") : ""),
    [item, proyekList],
  );
  const { data: editAnggotaRes } = useAnggotaTimList(editTimId);
  const editAnggotaList = useMemo(
    () => editAnggotaRes?.data ?? [],
    [editAnggotaRes?.data],
  );

  const isEditKetua = useMemo(() => {
    return editAnggotaList.some(
      (a: any) => a.pegawaiId === userPegawaiId && a.isKetua === true,
    );
  }, [editAnggotaList, userPegawaiId]);

  const canApproveEdit = isAdmin || isEditKetua;

  const editStatusOptions = useMemo(() => {
    if (canApproveEdit) return statusOptions;
    return statusOptions.filter(
      (opt) => opt.value !== "DISETUJUI" && opt.value !== "REVISI",
    );
  }, [canApproveEdit]);

  const submitEdit = form.handleSubmit(async (values) => {
    if (!item) return;
    try {
      await updateMutation.mutateAsync({
        id: item.id,
        ...values,
        description: values.description || undefined,
      });
      onOpenChange(false);
      router.refresh();
    } catch {
      // Handled by updateMutation state
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit RK Anggota</DialogTitle>
          <DialogDescription>
            Ubah informasi Rencana Kinerja Anggota
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submitEdit} className="space-y-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>
                Code <span className="text-red-500">*</span>
              </Label>
              <Input
                {...form.register("code")}
                className={cn(form.formState.errors.code && "border-red-400")}
              />
              <FormError message={form.formState.errors.code?.message} />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Controller
                name="status"
                control={form.control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {editStatusOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={form.formState.errors.status?.message} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>
              Nama RK <span className="text-red-500">*</span>
            </Label>
            <Input
              {...form.register("name")}
              className={cn(form.formState.errors.name && "border-red-400")}
            />
            <FormError message={form.formState.errors.name?.message} />
          </div>
          <div className="space-y-2">
            <Label>Deskripsi</Label>
            <Textarea
              {...form.register("description")}
              rows={3}
            />
            <FormError message={form.formState.errors.description?.message} />
          </div>

          {updateMutation.isError && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              Gagal mengubah RK Anggota. Silakan coba lagi.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// --- Delete Confirmation Dialog ---
export function DeleteRKAnggotaDialog({
  item,
  open,
  onOpenChange,
}: {
  item: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const deleteMutation = useDeleteRKAnggota();

  async function submitDelete() {
    if (!item) return;
    try {
      await deleteMutation.mutateAsync(item.id);
      onOpenChange(false);
      router.refresh();
    } catch {
      // Handled by deleteMutation state
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Hapus RK Anggota</DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus RK Anggota &quot;
            {item?.name}&quot;? Semua IKI Anggota dan Task Item
            terkait juga akan terhapus. Tindakan ini tidak dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={deleteMutation.isPending}
          >
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={submitDelete}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending && (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            )}
            Hapus
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
