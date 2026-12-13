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
import { Checkbox } from "@/presentation/components/registry-ui/checkbox";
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
            <div className="h-10 w-10 rounded-full bg-destructive/10 flex items-center justify-center">
              <UserMinus className="h-5 w-5 text-destructive" />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-destructive">
                Keluarkan Anggota dari Tim
              </DialogTitle>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Member Info */}
          <div className="bg-muted border border-border rounded-lg p-4">
            <div className="flex items-start gap-3">
              <AvatarInitials name={member.pegawai.namaLengkap} size="lg" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-base font-semibold text-foreground">
                    {member.pegawai.namaLengkap}
                  </p>
                  {member.isKetua && (
                    <Badge
                      variant="outline"
                      className="bg-warning-bg text-content-accent border-warning/30"
                    >
                      <Crown className="h-3 w-3 mr-1" />
                      Ketua
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-content-secondary font-mono mb-1">
                  NIP: {member.pegawai.nip}
                </p>
                <p className="text-xs text-content-secondary">{member.pegawai.jabatan}</p>
              </div>
            </div>
          </div>

          {/* Warning Message */}
          <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4">
            <div className="flex gap-3">
              <AlertTriangle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-destructive mb-2">
                  Konfirmasi Penghapusan
                </p>
                <DialogDescription className="text-sm text-destructive mb-0">
                  Anda akan mengeluarkan{" "}
                  <strong>{member.pegawai.namaLengkap}</strong> dari tim{" "}
                  <strong>{timName}</strong>.
                </DialogDescription>
              </div>
            </div>
          </div>

          {/* Additional warnings for Ketua */}
          {member.isKetua && (
            <div className="bg-warning-bg border border-warning/30 rounded-lg p-4">
              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-content-accent flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-content-accent mb-1">
                    Peringatan: Anggota adalah Ketua Tim
                  </p>
                  <ul className="text-xs text-content-accent space-y-1 list-disc list-inside">
                    <li>Ketua tim memiliki akses penuh ke semua proyek</li>
                    <li>Pastikan ada ketua lain atau tunjuk ketua baru</li>
                    <li>RK Ketua yang dibuat olehnya tidak akan terhapus</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Information about impact */}
          <div className="bg-muted border border-border rounded-lg p-4">
            <p className="text-xs font-medium text-foreground mb-2">
              Yang Akan Terjadi:
            </p>
            <ul className="text-xs text-content-secondary space-y-1.5">
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground mt-0.5">•</span>
                <span>Anggota tidak lagi memiliki akses ke tim ini</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground mt-0.5">•</span>
                <span>
                  Rencana Kinerja Anggota yang sudah dibuat tetap tersimpan
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground mt-0.5">•</span>
                <span>Anggota dapat ditambahkan kembali kapan saja</span>
              </li>
            </ul>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {/* Confirmation Checkbox */}
          <div className="flex items-start gap-3 p-3 bg-card border border-border rounded-lg">
            <Checkbox
              id="confirm-remove"
              checked={confirmed}
              onCheckedChange={(v) => setConfirmed(v === true)}
              className="mt-0.5"
            />
            <label
              htmlFor="confirm-remove"
              className="text-sm text-foreground cursor-pointer select-none"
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
