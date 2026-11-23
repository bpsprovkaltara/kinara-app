"use client";


/**
 * Modul: Komponen: remove-member-dialog.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/registry-ui/dialog";
import { Button } from "@/presentation/components/registry-ui/button";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { AvatarInitials } from "./avatar-initials";
import {
  AlertTriangle,
  Loader2,
  UserMinus,
  Crown,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";

interface AnggotaDetail {
  id: string;
  isKetua: boolean;
  pegawai: {
    id: string;
    nip: string;
    namaLengkap: string;
    jabatan: string;
  };
}

interface RemoveMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: AnggotaDetail | null;
  timName: string;
  onRemove: (anggotaId: string) => Promise<void>;
  isLoading?: boolean;
  error?: string | null;
}

/** Komponen: RemoveMemberDialog. */
export function RemoveMemberDialog({
  open,
  onOpenChange,
  member,
  timName,
  onRemove,
  isLoading = false,
  error = null,
}: RemoveMemberDialogProps) {
  const [confirmed, setConfirmed] = useState(false);

  const handleRemove = async () => {
    if (!member) return;
    try {
      await onRemove(member.id);
      setConfirmed(false);
      onOpenChange(false);
    } catch (error) {
      // Error handled by parent
    }
  };

  const handleClose = () => {
    setConfirmed(false);
    onOpenChange(false);
  };

  if (!member) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center">
              <UserMinus className="h-5 w-5 text-red-600" />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-red-600">
                Keluarkan Anggota dari Tim
              </DialogTitle>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Member Info */}
          <div className="bg-warm-50 border border-warm-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <AvatarInitials name={member.pegawai.namaLengkap} size="lg" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-base font-semibold text-navy-900">
                    {member.pegawai.namaLengkap}
                  </p>
                  {member.isKetua && (
                    <Badge
                      variant="outline"
                      className="bg-amber-50 text-amber-700 border-amber-200"
                    >
                      <Crown className="h-3 w-3 mr-1" />
                      Ketua
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-navy-500 font-mono mb-1">
                  NIP: {member.pegawai.nip}
                </p>
                <p className="text-xs text-navy-600">{member.pegawai.jabatan}</p>
              </div>
            </div>
          </div>

          {/* Warning Message */}
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-red-800 mb-2">
                  Konfirmasi Penghapusan
                </p>
                <DialogDescription className="text-sm text-red-700 mb-0">
                  Anda akan mengeluarkan{" "}
                  <strong>{member.pegawai.namaLengkap}</strong> dari tim{" "}
                  <strong>{timName}</strong>.
                </DialogDescription>
              </div>
            </div>
          </div>

          {/* Additional warnings for Ketua */}
          {member.isKetua && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-amber-800 mb-1">
                    Peringatan: Anggota adalah Ketua Tim
                  </p>
                  <ul className="text-xs text-amber-700 space-y-1 list-disc list-inside">
                    <li>Ketua tim memiliki akses penuh ke semua proyek</li>
                    <li>Pastikan ada ketua lain atau tunjuk ketua baru</li>
                    <li>RK Ketua yang dibuat olehnya tidak akan terhapus</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Information about impact */}
          <div className="bg-navy-50 border border-navy-200 rounded-lg p-4">
            <p className="text-xs font-medium text-navy-700 mb-2">
              Yang Akan Terjadi:
            </p>
            <ul className="text-xs text-navy-600 space-y-1.5">
              <li className="flex items-start gap-2">
                <span className="text-navy-400 mt-0.5">•</span>
                <span>Anggota tidak lagi memiliki akses ke tim ini</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-navy-400 mt-0.5">•</span>
                <span>
                  Rencana Kinerja Anggota yang sudah dibuat tetap tersimpan
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-navy-400 mt-0.5">•</span>
                <span>Anggota dapat ditambahkan kembali kapan saja</span>
              </li>
            </ul>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {/* Confirmation Checkbox */}
          <div className="flex items-start gap-3 p-3 bg-white border border-warm-200 rounded-lg">
            <input
              type="checkbox"
              id="confirm-remove"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-warm-300 text-red-600 focus:ring-red-500"
            />
            <label
              htmlFor="confirm-remove"
              className="text-sm text-navy-700 cursor-pointer select-none"
            >
              Saya memahami konsekuensi dan ingin mengeluarkan anggota ini dari
              tim
            </label>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={handleClose}
            disabled={isLoading}
          >
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={handleRemove}
            disabled={!confirmed || isLoading}
            className={cn(
              !confirmed && "opacity-50 cursor-not-allowed"
            )}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Mengeluarkan...
              </>
            ) : (
              <>
                <UserMinus className="h-4 w-4 mr-2" />
                Keluarkan dari Tim
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
