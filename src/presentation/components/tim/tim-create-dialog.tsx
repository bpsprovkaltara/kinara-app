"use client";

/**
 * Komponen: TimCreateDialog
 * Tanggung jawab: Dialog create tim multi-step (Langkah 1 info + Langkah 2 pilih anggota).
 * SEMUA state (createStep, selectedNewMembers, memberSearchQuery) tetap di page.
 * Komponen ini hanya render berdasarkan props + memanggil callback yang disediakan page.
 * Transisi langkah (setCreateStep) dilakukan di page via onStep1Submit.
 */

import { Controller } from "react-hook-form";
import type { UseFormRegister, Control, FieldErrors } from "react-hook-form";
import { Search, Loader2, UserPlus, X, CheckCircle2, Users2 } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FormError } from "@/presentation/components/ui/form-error";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Checkbox } from "@/presentation/components/ui/checkbox";
import { Combobox } from "@/presentation/components/ui/combobox";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import type { z } from "zod";
import { CreateTimSchema } from "@/shared/validations/tim.validation";
import type { CreateTimInput } from "@/shared/validations/tim.validation";

interface IKUItem {
  id: string;
  code: string;
  name: string;
}

interface PegawaiItem {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  status: string;
}

interface TimCreateDialogProps {
  /** Apakah dialog terbuka. */
  open: boolean;
  /**
   * Callback buka/tutup dialog.
   * Page bertanggung jawab me-reset step, selectedNewMembers, memberSearchQuery,
   * dan createForm saat dialog ditutup.
   */
  onOpenChange: (open: boolean) => void;
  /** Langkah aktif: 1 = form info tim, 2 = pilih anggota. */
  createStep: 1 | 2;
  /**
   * Handler submit Step 1 (form info tim).
   * Page melakukan trigger validasi; jika valid setCreateStep(2).
   * Diteruskan ke atribut onSubmit form agar berfungsi dengan tombol type="submit".
   */
  onStep1Submit: React.FormEventHandler<HTMLFormElement>;
  /** Handler submit final (Step 2) — Page memanggil mutasi create + addAnggota. */
  onFinalSubmit: () => void;
  /** Kembali ke Step 1 dari Step 2. */
  onBackToStep1: () => void;
  /** register dari createForm di page. */
  register: UseFormRegister<z.input<typeof CreateTimSchema>>;
  /** control dari createForm di page. */
  control: Control<z.input<typeof CreateTimSchema>>;
  /** errors dari createForm.formState di page. */
  errors: FieldErrors<z.input<typeof CreateTimSchema>>;
  /** Kata kunci pencarian anggota di Step 2. */
  memberSearchQuery: string;
  /** Callback perubahan kata kunci pencarian anggota. */
  onMemberSearchChange: (q: string) => void;
  /** Daftar anggota yang telah dipilih di Step 2. */
  selectedNewMembers: { pegawai: any; isKetua: boolean }[];
  /** Toggle pilih/batal pilih pegawai sebagai anggota tim. */
  onToggleMember: (pegawai: any) => void;
  /** Daftar pegawai tersedia untuk dipilih di Step 2 (sudah difilter dari page). */
  pegawaiOptions: PegawaiItem[];
  /** Semua pegawai aktif (dipakai untuk tampil pesan kosong di Step 2). */
  availablePegawaiCount: number;
  /** Daftar IKU untuk checkbox di Step 1. */
  ikuList: IKUItem[];
  /** Daftar semua pegawai aktif untuk Combobox ketua di Step 1. */
  allPegawaiOptions: { id: string; namaLengkap: string; jabatan: string }[];
  /** True saat mutasi create sedang berjalan. */
  isCreatePending: boolean;
  /** True saat mutasi addAnggota sedang berjalan. */
  isAddAnggotaPending: boolean;
  /** True jika mutasi create gagal (tampil pesan error di Step 1). */
  isCreateError: boolean;
}

/** Dialog create tim multi-step — Step 1: info tim, Step 2: pilih anggota. */
export function TimCreateDialog({
  open,
  onOpenChange,
  createStep,
  onStep1Submit,
  onFinalSubmit,
  onBackToStep1,
  register,
  control,
  errors,
  memberSearchQuery,
  onMemberSearchChange,
  selectedNewMembers,
  onToggleMember,
  pegawaiOptions,
  availablePegawaiCount,
  ikuList,
  allPegawaiOptions,
  isCreatePending,
  isAddAnggotaPending,
  isCreateError,
}: TimCreateDialogProps) {
  const isFinalPending = isCreatePending || isAddAnggotaPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "rounded-2xl transition-all duration-300",
          createStep === 2 ? "sm:max-w-3xl p-0" : "sm:max-w-lg",
        )}
      >
        {createStep === 1 ? (
          <>
            <DialogHeader>
              <DialogTitle>Buat Tim Baru</DialogTitle>
              <DialogDescription>
                Langkah 1: Masukkan informasi tim dan IKU yang akan dicapai
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={onStep1Submit} className="space-y-4 py-2">
              <div>
                <Label className="text-navy-700 mb-1.5">Nama Tim</Label>
                <Input
                  placeholder="Contoh: Tim Survei Ekonomi"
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
                  Ketua Tim <span className="text-red-500">*</span>
                </Label>
                <Controller
                  name="ketuaPegawaiId"
                  control={control}
                  render={({ field }) => (
                    <Combobox
                      options={allPegawaiOptions.map((p) => ({
                        value: p.id,
                        label: p.namaLengkap,
                        description: p.jabatan,
                      }))}
                      value={field.value}
                      onValueChange={field.onChange}
                      placeholder="Pilih ketua tim"
                      searchPlaceholder="Cari nama/jabatan..."
                      className={cn(
                        errors.ketuaPegawaiId && "border-red-400",
                      )}
                    />
                  )}
                />
                <FormError message={errors.ketuaPegawaiId?.message} />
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
                              id={`iku-${iku.id}`}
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
                              htmlFor={`iku-${iku.id}`}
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
                        id="create-isActive"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                  <Label
                    htmlFor="create-isActive"
                    className="text-sm text-navy-700 font-normal cursor-pointer"
                  >
                    Tim aktif
                  </Label>
                </div>
                <FormError message={errors.isActive?.message} />
              </div>

              {isCreateError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal membuat tim. Silakan coba lagi.
                </p>
              )}

              <DialogFooter className="pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                >
                  Batal
                </Button>
                <Button type="submit">Selanjutnya</Button>
              </DialogFooter>
            </form>
          </>
        ) : (
          <>
            <DialogHeader className="px-6 pt-6 pb-4 border-b border-warm-100">
              <DialogTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-navy-600" />
                Pilih Anggota Tim Baru
              </DialogTitle>
              <DialogDescription>
                Langkah 2: Pilih anggota yang akan dimasukkan ke dalam tim
              </DialogDescription>
            </DialogHeader>

            <div className="px-6 space-y-4 pt-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
                <Input
                  placeholder="Cari berdasarkan nama, NIP, atau jabatan..."
                  value={memberSearchQuery}
                  onChange={(e) => onMemberSearchChange(e.target.value)}
                  className="pl-10 rounded-xl border-warm-200"
                />
                {memberSearchQuery && (
                  <button
                    onClick={() => onMemberSearchChange("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="px-6 pb-6 pt-2">
              {availablePegawaiCount === 0 ? (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-center">
                  <Users2 className="h-12 w-12 text-amber-600 mx-auto mb-3" />
                  <p className="text-sm text-amber-800 font-medium mb-1">
                    Tidak Ada Pegawai Tersedia
                  </p>
                  <p className="text-xs text-amber-700">
                    Belum ada data pegawai di sistem.
                  </p>
                </div>
              ) : pegawaiOptions.length === 0 ? (
                <div className="bg-navy-50 rounded-lg p-6 text-center">
                  <Search className="h-12 w-12 text-navy-400 mx-auto mb-3" />
                  <p className="text-sm text-navy-600 font-medium mb-1">
                    Tidak Ditemukan
                  </p>
                  <p className="text-xs text-navy-500">
                    Tidak ada pegawai yang cocok dengan pencarian &quot;
                    {memberSearchQuery}&quot;
                  </p>
                </div>
              ) : (
                <>
                  <Label className="text-xs text-navy-500 mb-2 block">
                    Pilih Pegawai ({pegawaiOptions.length})
                  </Label>
                  <div className="h-[300px] overflow-y-auto rounded-lg border border-warm-200">
                    <div className="p-2 space-y-1">
                      {pegawaiOptions.map((pegawai: any) => {
                        const selected = selectedNewMembers.some(
                          (m) => m.pegawai.id === pegawai.id,
                        );
                        return (
                          <button
                            key={pegawai.id}
                            type="button"
                            onClick={() => onToggleMember(pegawai)}
                            className={cn(
                              "w-full flex items-center gap-3 p-3 rounded-lg transition-all text-left",
                              selected
                                ? "bg-emerald-50 border-2 border-emerald-300"
                                : "bg-white hover:bg-warm-50 border-2 border-transparent",
                            )}
                          >
                            <div
                              className={cn(
                                "flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors",
                                selected
                                  ? "bg-emerald-500 border-emerald-500"
                                  : "border-warm-300",
                              )}
                            >
                              {selected && (
                                <CheckCircle2 className="h-4 w-4 text-white" />
                              )}
                            </div>
                            <AvatarInitials name={pegawai.namaLengkap} size="md" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-navy-900 truncate">
                                {pegawai.namaLengkap}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-xs text-navy-500 font-mono">
                                  {pegawai.nip}
                                </span>
                                <span className="text-xs text-navy-400">•</span>
                                <span className="text-xs text-navy-500 truncate">
                                  {pegawai.jabatan}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            <DialogFooter className="px-6 pb-6 pt-2 border-t border-warm-100 flex items-center justify-between">
              <Button
                variant="ghost"
                onClick={onBackToStep1}
                disabled={isFinalPending}
              >
                Kembali
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                  disabled={isFinalPending}
                >
                  Batal
                </Button>
                <Button onClick={onFinalSubmit} disabled={isFinalPending}>
                  {isFinalPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      Simpan Tim{" "}
                      {selectedNewMembers.length > 0 &&
                        `(+${selectedNewMembers.length} Akun)`}
                    </>
                  )}
                </Button>
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
