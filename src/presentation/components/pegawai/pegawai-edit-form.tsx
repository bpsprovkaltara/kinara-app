"use client";

/** Form lokal pegawai; profil identitas tetap dikelola oleh Menara. */
import type { Control, FieldErrors } from "react-hook-form";
import { Controller } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { FormSheet } from "@/presentation/components/shared/form-sheet";
import { Button } from "@/presentation/components/registry-ui/button";
import { Label } from "@/presentation/components/registry-ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/presentation/components/registry-ui/select";
import { FormError } from "@/presentation/components/ui/form-error";
import { useSession } from "next-auth/react";
import { getRoleOptions } from "@/shared/constants/role.constants";
import type { MenaraReadOnlyUpdatePegawaiInput } from "@/shared/validations/pegawai.validation";

interface PegawaiListItem { id: string; namaLengkap: string; jabatan: string; status: string }
interface Props {
  open: boolean; onOpenChange: (open: boolean) => void;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  control: Control<MenaraReadOnlyUpdatePegawaiInput>; errors: FieldErrors<MenaraReadOnlyUpdatePegawaiInput>;
  pegawaiList: PegawaiListItem[]; currentPegawaiId: string;
  isPending: boolean; formError: string;
}

/** Menyunting hanya role dan atasan yang merupakan data milik Kinara. */
export function PegawaiEditForm({ open, onOpenChange, onSubmit, control, errors, pegawaiList, currentPegawaiId, isPending, formError }: Props) {
  const { data: session } = useSession();
  return <FormSheet open={open} onOpenChange={onOpenChange} title="Edit Data Lokal" description="Profil kepegawaian dikelola melalui Menara." footer={<><Button variant="ghost" onClick={() => onOpenChange(false)}>Batal</Button><Button type="submit" form="edit-pegawai-form" disabled={isPending}>{isPending && <Loader2 className="h-4 w-4 animate-spin" />}Simpan</Button></>}>
    <form id="edit-pegawai-form" onSubmit={onSubmit} className="space-y-4">
      {formError && <p className="text-sm text-feedback-danger">{formError}</p>}
      <div><Label>Role</Label><Controller name="role" control={control} render={({ field }) => <Select value={field.value} onValueChange={field.onChange}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{getRoleOptions(null, session?.user?.pegawai?.role).map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent></Select>} /><FormError message={errors.role?.message} /></div>
      <div><Label>Atasan</Label><Controller name="atasanId" control={control} render={({ field }) => <Select value={field.value ?? "NONE"} onValueChange={(v) => field.onChange(v === "NONE" ? null : v)}><SelectTrigger><SelectValue placeholder="Pilih atasan" /></SelectTrigger><SelectContent><SelectItem value="NONE">Tanpa atasan</SelectItem>{pegawaiList.filter((p) => p.id !== currentPegawaiId).map((p) => <SelectItem key={p.id} value={p.id}>{p.namaLengkap}</SelectItem>)}</SelectContent></Select>} /><FormError message={errors.atasanId?.message} /></div>
    </form>
  </FormSheet>;
}
