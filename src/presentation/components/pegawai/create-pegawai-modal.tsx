"use client";


/**
 * Modul: Komponen: create-pegawai-modal.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState } from "react";
import { useForm, Controller, SubmitHandler } from "react-hook-form";
import { useSession } from "next-auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createPegawaiSchema,
  type PegawaiFormInput,
} from "@/shared/validations/pegawai.validation";
import { handlePhoneChange } from "@/shared/validations/phone.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import { Plus, Loader2, Calendar as CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { DatePicker } from "@/presentation/components/registry-ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { useCreatePegawai } from "@/presentation/hooks/use-pegawai";
import { useUnitKerjaList, UnitKerjaData } from "@/presentation/hooks/use-unit-kerja";
import {
  getJabatanOptions,
  getGolonganOptions,
  JENIS_JABATAN_OPTIONS,
} from "@/shared/constants/pegawai.constants";
import { cn } from "@/shared/utils/cn";
import { getRoleOptions } from "@/shared/constants/role.constants";

interface CreatePegawaiModalProps {
  isOpen: boolean;
  onClose: () => void;
}


/** Komponen: CreatePegawaiModal. */
export function CreatePegawaiModal({ isOpen, onClose }: CreatePegawaiModalProps) {
  const [formError, setFormError] = useState("");
  const createMutation = useCreatePegawai();
  const { data: session } = useSession();
  const { data: unitKerjaData } = useUnitKerjaList();
  const unitKerjaList = unitKerjaData?.data || [];

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<PegawaiFormInput>({
    resolver: zodResolver(createPegawaiSchema),
    defaultValues: {
      email: "",
      password: "",
      nip: "",
      nipBps: "",
      namaLengkap: "",
      nomorHp: "+62",
      jabatan: "",
      jenisJabatan: "" as any,
      golongan: "",
      eselon: "",
      unitKerjaId: "",
      atasanId: "",
      tanggalMasuk: "",
      status: "AKTIF" as any,
      role: "PEGAWAI" as any,
      foto: "",
    },
  });

  const watchJenisJabatan = watch("jenisJabatan");
  const watchUnitKerjaId = watch("unitKerjaId");
  // Label role mengikuti satker terpilih: Bagian Umum (provinsi) vs Subbagian Umum (kab/kota).
  const roleOptions = getRoleOptions(unitKerjaList.find((u: UnitKerjaData) => u.id === watchUnitKerjaId)?.jenisSatker, session?.user?.pegawai?.role);

  const onSubmit: SubmitHandler<PegawaiFormInput> = (values) => {
    setFormError("");
    createMutation.mutate(
      {
        ...values,
        nipBps: values.nipBps || undefined,
        nomorHp: values.nomorHp || undefined,
        eselon: values.eselon || undefined,
        atasanId: values.atasanId || undefined,
        foto: values.foto || undefined,
      },
      {
        onSuccess: () => {
          reset();
          onClose();
        },
        onError: (err: any) =>
          setFormError(err.message || "Gagal membuat pegawai"),
      },
    );
  };

  function generatePassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const specials = "!@#$%&*";
    let pwd = "";
    for (let i = 0; i < 10; i++)
      pwd += chars[Math.floor(Math.random() * chars.length)];
    pwd += specials[Math.floor(Math.random() * specials.length)];
    pwd += String(Math.floor(Math.random() * 10));
    setValue("password", pwd, { shouldValidate: true });
    setFormError("");
  }

  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tambah Pegawai Baru</DialogTitle>
          <DialogDescription>
            Buat data pegawai beserta akun pengguna.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          {formError && (
            <p className="text-sm text-feedback-danger bg-feedback-danger-bg px-3 py-2 rounded-lg">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Label className="text-content-primary mb-1.5">Email</Label>
              <Input
                type="email"
                {...register("email")}
                placeholder="email@domain.com"
                className={cn(errors.email && "border-destructive")}
              />
              <FormError message={errors.email?.message} />
            </div>
            <div className="col-span-2">
              <Label className="text-content-primary mb-1.5">Password</Label>
              <div className="flex gap-2">
                <Input
                  type="text"
                  {...register("password")}
                  placeholder="Min. 8 karakter, huruf besar, angka, spesial"
                  className={cn("flex-1", errors.password && "border-destructive")}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={generatePassword}
                  className="shrink-0"
                >
                  Generate
                </Button>
              </div>
              <FormError message={errors.password?.message} />
            </div>
          </div>

          <div className="border-t border-border-subtle pt-4 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-content-primary mb-1.5">NIP</Label>
                <Input
                  {...register("nip")}
                  placeholder="18 digit NIP"
                  maxLength={18}
                  className={cn(errors.nip && "border-destructive")}
                />
                <FormError message={errors.nip?.message} />
              </div>
              <div>
                <Label className="text-content-primary mb-1.5">NIP BPS (Opsional)</Label>
                <Input
                  {...register("nipBps")}
                  placeholder="9 digit"
                  maxLength={9}
                  className={cn(errors.nipBps && "border-destructive")}
                />
                <FormError message={errors.nipBps?.message} />
              </div>
            </div>
            <div>
              <Label className="text-content-primary mb-1.5">Nama Lengkap</Label>
              <Input
                {...register("namaLengkap")}
                placeholder="Nama lengkap pegawai"
                className={cn(errors.namaLengkap && "border-destructive")}
              />
              <FormError message={errors.namaLengkap?.message} />
            </div>
            <div>
              <Label className="text-content-primary mb-1.5">Nomor HP</Label>
              <Controller
                name="nomorHp"
                control={control}
                render={({ field }) => (
                  <Input
                    value={field.value}
                    onChange={(e) => handlePhoneChange(e, field.onChange)}
                    placeholder="+62812..."
                    className={cn(errors.nomorHp && "border-destructive")}
                  />
                )}
              />
              <FormError message={errors.nomorHp?.message} />
            </div>
            <div>
              <Label className="text-content-primary mb-1.5">Role Sistem</Label>
              <Controller
                name="role"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className={cn(errors.role && "border-destructive")}>
                      <SelectValue placeholder="Pilih role" />
                    </SelectTrigger>
                    <SelectContent>
                      {roleOptions.map((r) => (
                        <SelectItem key={r.value} value={r.value}>
                          {r.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={errors.role?.message} />
            </div>
            <div>
              <Label className="text-content-primary mb-1.5">Jenis Jabatan</Label>
              <Controller
                name="jenisJabatan"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      field.onChange(v);
                      setValue("jabatan", "");
                      setValue("golongan", "");
                    }}
                  >
                    <SelectTrigger className={cn(errors.jenisJabatan && "border-destructive")}>
                      <SelectValue placeholder="Pilih jenis jabatan" />
                    </SelectTrigger>
                    <SelectContent>
                      {JENIS_JABATAN_OPTIONS.map((j) => (
                        <SelectItem key={j.value} value={j.value}>
                          {j.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={errors.jenisJabatan?.message} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-content-primary mb-1.5">Jabatan</Label>
                <Controller
                  name="jabatan"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={!watchJenisJabatan}
                    >
                      <SelectTrigger className={cn(errors.jabatan && "border-destructive")}>
                        <SelectValue placeholder="Pilih jabatan" />
                      </SelectTrigger>
                      <SelectContent>
                        {getJabatanOptions(watchJenisJabatan || "").map((j) => (
                          <SelectItem key={j.value} value={j.value}>
                            {j.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FormError message={errors.jabatan?.message} />
              </div>
              <div>
                <Label className="text-content-primary mb-1.5">Golongan</Label>
                <Controller
                  name="golongan"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={!watchJenisJabatan}
                    >
                      <SelectTrigger className={cn(errors.golongan && "border-destructive")}>
                        <SelectValue placeholder="Pilih golongan" />
                      </SelectTrigger>
                      <SelectContent>
                        {getGolonganOptions(watchJenisJabatan || "").map((g) => (
                          <SelectItem key={g.value} value={g.value}>
                            {g.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FormError message={errors.golongan?.message} />
              </div>
            </div>
            <div>
              <Label className="text-content-primary mb-1.5">Unit Kerja</Label>
              <Controller
                name="unitKerjaId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className={cn(errors.unitKerjaId && "border-destructive")}>
                      <SelectValue placeholder="Pilih unit kerja" />
                    </SelectTrigger>
                    <SelectContent>
                      {unitKerjaList.map((u: UnitKerjaData) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FormError message={errors.unitKerjaId?.message} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-content-primary mb-1.5">Tanggal Masuk</Label>
                <Controller
                  name="tanggalMasuk"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      date={field.value ? new Date(field.value) : null}
                      onChange={(date) =>
                        field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                      }
                      className={cn(errors.tanggalMasuk && "border-destructive")}
                    />
                  )}
                />
                <FormError message={errors.tanggalMasuk?.message} />
              </div>
              <div>
                <Label className="text-content-primary mb-1.5">Eselon (Opsional)</Label>
                <Input
                  {...register("eselon")}
                  placeholder="Contoh: II.a"
                  className={cn(errors.eselon && "border-destructive")}
                />
                <FormError message={errors.eselon?.message} />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-6 border-t border-border-subtle">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              className="rounded-xl"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-xl px-8"
            >
              {createMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              Simpan Pegawai
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
