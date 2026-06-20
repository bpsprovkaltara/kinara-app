"use client";

/**
 * FormSheet edit pegawai — berisi semua field form react-hook-form.
 * State (useForm) tetap di page; komponen ini hanya presentasi.
 */

import {
  UseFormRegister,
  Control,
  FieldErrors,
  UseFormWatch,
  UseFormSetValue,
} from "react-hook-form";
import { Controller } from "react-hook-form";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";

import { FormSheet } from "@/presentation/components/shared/form-sheet";
import { Button } from "@/presentation/components/ui/button";
import { Label } from "@/presentation/components/ui/label";
import { Input } from "@/presentation/components/ui/input";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { FormError } from "@/presentation/components/ui/form-error";
import { cn } from "@/shared/utils/cn";
import {
  getJabatanOptions,
  getGolonganOptions,
  JENIS_JABATAN_OPTIONS,
  STATUS_PEGAWAI_OPTIONS,
} from "@/shared/constants/pegawai.constants";
import { handlePhoneChange } from "@/shared/validations/phone.validation";
import { ROLE_OPTIONS } from "./pegawai-detail.helpers";
import type { UpdatePegawaiFormInput } from "@/shared/validations/pegawai.validation";

interface UnitKerjaItem {
  id: string;
  code: string;
  name: string;
}

interface PegawaiListItem {
  id: string;
  namaLengkap: string;
  jabatan: string;
  status: string;
}

interface PegawaiEditFormProps {
  /** Apakah sheet terbuka. */
  open: boolean;
  /** Callback untuk menutup/membuka sheet. */
  onOpenChange: (open: boolean) => void;
  /** Handler submit yang diterima dari page (sudah dibungkus handleSubmit). */
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  /** register dari useForm di page. */
  register: UseFormRegister<UpdatePegawaiFormInput>;
  /** control dari useForm di page. */
  control: Control<UpdatePegawaiFormInput>;
  /** errors dari formState di page. */
  errors: FieldErrors<UpdatePegawaiFormInput>;
  /** watch dari useForm di page (dipakai untuk jenisJabatan). */
  watchJenisJabatan: string;
  /** setValue dari useForm di page. */
  setValue: UseFormSetValue<UpdatePegawaiFormInput>;
  /** Daftar unit kerja untuk pilihan select. */
  unitKerjaList: UnitKerjaItem[];
  /** Daftar pegawai untuk pilihan atasan. */
  pegawaiList: PegawaiListItem[];
  /** ID pegawai yang sedang diedit (untuk filter diri sendiri dari daftar atasan). */
  currentPegawaiId: string;
  /** NIP pegawai aktif untuk tampilan field read-only. */
  nipReadOnly: string;
  /** True saat mutasi update sedang berjalan. */
  isPending: boolean;
  /** Pesan error dari server yang ditampilkan di atas form. */
  formError: string;
}

/**
 * Sheet form edit pegawai.
 * Menerima semua method react-hook-form dari page dan meneruskan ke field.
 * Perilaku submit identik dengan versi inline di page.
 */
export function PegawaiEditForm({
  open,
  onOpenChange,
  onSubmit,
  register,
  control,
  errors,
  watchJenisJabatan,
  setValue,
  unitKerjaList,
  pegawaiList,
  currentPegawaiId,
  nipReadOnly,
  isPending,
  formError,
}: PegawaiEditFormProps) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Edit Pegawai"
      description="Ubah data pegawai. NIP, Email, dan password tidak dapat diubah di sini."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            type="submit"
            form="edit-pegawai-form"
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan...
              </>
            ) : (
              "Simpan Perubahan"
            )}
          </Button>
        </>
      }
    >
      <form
        id="edit-pegawai-form"
        onSubmit={onSubmit}
        className="space-y-4"
      >
        {formError && (
          <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
            {formError}
          </p>
        )}
        <div className="bg-warm-50 border border-warm-200 rounded-xl p-4">
          <Label className="text-navy-700 mb-1.5 text-xs">NIP (Read-only)</Label>
          <p className="text-sm font-mono text-navy-900">{nipReadOnly}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label className="text-navy-700 mb-1.5">NIP BPS (Opsional)</Label>
            <Input
              {...register("nipBps")}
              placeholder="9 digit"
              maxLength={9}
              className={cn("rounded-xl border-warm-200", errors.nipBps && "border-red-400")}
            />
            <FormError message={errors.nipBps?.message} />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Nomor HP</Label>
            <Controller
              name="nomorHp"
              control={control}
              render={({ field }) => (
                <Input
                  value={field.value}
                  onChange={(e) => handlePhoneChange(e, field.onChange)}
                  placeholder="+62812..."
                  className={cn("rounded-xl border-warm-200", errors.nomorHp && "border-red-400")}
                />
              )}
            />
            <FormError message={errors.nomorHp?.message} />
          </div>
        </div>
        <div>
          <Label className="text-navy-700 mb-1.5">Nama Lengkap</Label>
          <Input
            {...register("namaLengkap")}
            placeholder="Nama lengkap pegawai"
            className={cn("rounded-xl border-warm-200", errors.namaLengkap && "border-red-400")}
          />
          <FormError message={errors.namaLengkap?.message} />
        </div>
        <div>
          <Label className="text-navy-700 mb-1.5">Jenis Jabatan</Label>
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
                <SelectTrigger className={cn("rounded-xl border-warm-200", errors.jenisJabatan && "border-red-400")}>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label className="text-navy-700 mb-1.5">Jabatan</Label>
            <Controller
              name="jabatan"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={!watchJenisJabatan}
                >
                  <SelectTrigger className={cn("rounded-xl border-warm-200", errors.jabatan && "border-red-400")}>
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
            <Label className="text-navy-700 mb-1.5">Golongan</Label>
            <Controller
              name="golongan"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={!watchJenisJabatan}
                >
                  <SelectTrigger className={cn("rounded-xl border-warm-200", errors.golongan && "border-red-400")}>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label className="text-navy-700 mb-1.5">Eselon (Opsional)</Label>
            <Input
              {...register("eselon")}
              placeholder="Contoh: III"
              className={cn("rounded-xl border-warm-200", errors.eselon && "border-red-400")}
            />
            <FormError message={errors.eselon?.message} />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Tanggal Masuk</Label>
            <Controller
              name="tanggalMasuk"
              control={control}
              render={({ field }) => (
                <DatePicker
                  date={field.value ? new Date(field.value) : undefined}
                  onSelect={(date) =>
                    field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                  }
                  className={cn("rounded-xl border-warm-200", errors.tanggalMasuk && "border-red-400")}
                />
              )}
            />
            <FormError message={errors.tanggalMasuk?.message} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label className="text-navy-700 mb-1.5">Unit Kerja</Label>
            <Controller
              name="unitKerjaId"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className={cn("rounded-xl border-warm-200", errors.unitKerjaId && "border-red-400")}>
                    <SelectValue placeholder="Pilih unit kerja" />
                  </SelectTrigger>
                  <SelectContent>
                    {unitKerjaList.map((uk) => (
                      <SelectItem key={uk.id} value={uk.id}>
                        {uk.code} - {uk.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FormError message={errors.unitKerjaId?.message} />
          </div>
          <div>
            <Label className="text-navy-700 mb-1.5">Atasan (Opsional)</Label>
            <Controller
              name="atasanId"
              control={control}
              render={({ field }) => (
                <Select value={field.value || undefined} onValueChange={field.onChange}>
                  <SelectTrigger className="rounded-xl border-warm-200">
                    <SelectValue placeholder="Tidak ada atasan" />
                  </SelectTrigger>
                  <SelectContent>
                    {pegawaiList
                      .filter((p) => p.status === "AKTIF" && p.id !== currentPegawaiId)
                      .map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.namaLengkap} - {p.jabatan}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FormError message={errors.atasanId?.message} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label className="text-navy-700 mb-1.5">Role</Label>
            <Controller
              name="role"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className={cn("rounded-xl border-warm-200", errors.role && "border-red-400")}>
                    <SelectValue placeholder="Pilih role" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((r) => (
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
            <Label className="text-navy-700 mb-1.5">Status</Label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className={cn("rounded-xl border-warm-200", errors.status && "border-red-400")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_PEGAWAI_OPTIONS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FormError message={errors.status?.message} />
          </div>
        </div>
      </form>
    </FormSheet>
  );
}
