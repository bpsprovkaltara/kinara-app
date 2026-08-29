"use client";

/**
 * Komponen: TimManageMembersDialog
 * Tanggung jawab: Dialog kelola tim — tab Anggota (MemberManagementPanel) dan
 * tab Bahan (TimBahanPanel). Logika add/remove/toggle anggota tetap di page.
 */

import dynamic from "next/dynamic";
import { Paperclip, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/presentation/components/ui/tabs";
import type { AnggotaTim } from "@/presentation/hooks/use-tim";

const MemberManagementPanel = dynamic(() =>
  import("@/presentation/components/shared/member-management-panel").then(
    (m) => m.MemberManagementPanel,
  ),
);

const TimBahanPanel = dynamic(() =>
  import("@/presentation/components/tim/tim-bahan-panel").then(
    (m) => m.TimBahanPanel,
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
  /** Callback buka dialog tambah anggota (tutup dialog ini lalu buka AddMemberDialog). */
  onAddMember: () => void;
  /** Callback buka dialog konfirmasi hapus anggota berdasarkan anggotaId. */
  onRemoveMember: (anggotaId: string) => void;
  /** Callback toggle peran ketua anggota. */
  onToggleRole: (anggotaId: string, isKetua: boolean) => Promise<void>;
}

/** Dialog kelola tim: tab Anggota + tab Bahan. */
export function TimManageMembersDialog({
  open,
  onOpenChange,
  timId,
  timName,
  members,
  isLoading,
  onAddMember,
  onRemoveMember,
  onToggleRole,
}: TimManageMembersDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl rounded-2xl p-0 max-h-[90vh] overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-warm-100">
          <DialogTitle>Kelola Tim</DialogTitle>
          <DialogDescription>
            Kelola anggota dan bahan untuk tim {timName}
          </DialogDescription>
        </DialogHeader>
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          <Tabs defaultValue="anggota">
            <TabsList className="mb-4">
              <TabsTrigger value="anggota">
                <Users className="h-3.5 w-3.5 mr-1.5" />
                Anggota
              </TabsTrigger>
              <TabsTrigger value="bahan">
                <Paperclip className="h-3.5 w-3.5 mr-1.5" />
                Bahan
              </TabsTrigger>
            </TabsList>
            <TabsContent value="anggota" className="mt-0">
              <MemberManagementPanel
                timId={timId}
                timName={timName}
                members={members as any}
                isLoading={isLoading}
                onAddMember={onAddMember}
                onRemoveMember={onRemoveMember}
                onToggleRole={onToggleRole}
              />
            </TabsContent>
            <TabsContent value="bahan" className="mt-0">
              <TimBahanPanel timId={timId} />
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
