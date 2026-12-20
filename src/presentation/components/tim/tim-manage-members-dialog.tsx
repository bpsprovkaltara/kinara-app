"use client";

/**
 * Komponen: TimManageMembersDialog
 * Tanggung jawab: Dialog kelola anggota tim (tampilan panel MemberManagementPanel).
 * Semua logika add/remove/toggle tetap di page; komponen ini hanya wrapper presentasi.
 */

import dynamic from "next/dynamic";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import type { AnggotaTim } from "@/presentation/hooks/use-tim";

const MemberManagementPanel = dynamic(() =>
  import("@/presentation/components/shared/member-management-panel").then(
    (m) => m.MemberManagementPanel,
  ),
);

interface TimManageMembersDialogProps {
  /** Apakah dialog terbuka. */
  open: boolean;
  /** Callback buka/tutup dialog. */
  onOpenChange: (open: boolean) => void;
  /** ID tim yang sedang dikelola. */
  timId: string;
  /** Nama tim yang sedang dikelola (untuk judul dialog). */
  timName: string;
  /** Daftar anggota tim aktif. */
  members: AnggotaTim[];
  /** True saat data anggota sedang dimuat. */
  isLoading: boolean;
  /** True jika daftar anggota aktif gagal dimuat. */
  isError?: boolean;
  readOnly?: boolean;
  /** Callback buka dialog tambah anggota (tutup dialog ini lalu buka AddMemberDialog). */
  onAddMember: () => void;
  /** Callback buka dialog konfirmasi hapus anggota berdasarkan anggotaId. */
  onRemoveMember: (anggotaId: string) => void;
  /** Callback toggle peran ketua anggota. */
  onToggleRole: (anggotaId: string, isKetua: boolean) => Promise<void>;
  /** Callback buka dialog ubah status lapangan + catatan (issue #54). */
  onChangeStatus?: (anggotaId: string) => void;
}

/** Dialog yang membungkus MemberManagementPanel untuk mengelola anggota tim. */
export function TimManageMembersDialog({
  open,
  onOpenChange,
  timId,
  timName,
  members,
  isLoading,
  isError = false,
  readOnly = false,
  onAddMember,
  onRemoveMember,
  onToggleRole,
  onChangeStatus,
}: TimManageMembersDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl rounded-2xl p-0 max-h-[90vh] overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border-subtle">
          <DialogTitle>{readOnly ? "Anggota Tim" : "Kelola Anggota Tim"}</DialogTitle>
          <DialogDescription>
            {readOnly ? "Daftar anggota" : "Kelola anggota"} untuk tim {timName}
          </DialogDescription>
        </DialogHeader>
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          <MemberManagementPanel
            timId={timId}
            timName={timName}
            members={members as any}
            isLoading={isLoading}
            isError={isError}
            readOnly={readOnly}
            onAddMember={onAddMember}
            onRemoveMember={onRemoveMember}
            onToggleRole={onToggleRole}
            onChangeStatus={onChangeStatus}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
