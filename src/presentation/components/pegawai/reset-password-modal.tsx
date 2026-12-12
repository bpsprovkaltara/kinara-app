"use client";


/**
 * Modul: Komponen: reset-password-modal.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState, useEffect } from "react";
import { Loader2, KeyRound, Copy, Check } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import { useResetPegawaiPassword, PegawaiData } from "@/presentation/hooks/use-pegawai";

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  pegawai: PegawaiData | null;
}

/** Komponen: ResetPasswordModal. */
export function ResetPasswordModal({ isOpen, onClose, pegawai }: ResetPasswordModalProps) {
  const [newPassword, setNewPassword] = useState("");
  const [formError, setFormError] = useState("");
  const [copied, setCopied] = useState(false);
  const resetPasswordMutation = useResetPegawaiPassword();

  useEffect(() => {
    if (isOpen) {
      generatePassword();
      setCopied(false);
    }
  }, [isOpen]);

  function generatePassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const specials = "!@#$%&*";
    let pwd = "";
    for (let i = 0; i < 10; i++)
      pwd += chars[Math.floor(Math.random() * chars.length)];
    pwd += specials[Math.floor(Math.random() * specials.length)];
    pwd += String(Math.floor(Math.random() * 10));
    setNewPassword(pwd);
    setFormError("");
  }

  const handleReset = () => {
    if (!pegawai) return;
    setFormError("");
    resetPasswordMutation.mutate(
      { id: pegawai.id, newPassword },
      {
        onSuccess: () => {
          onClose();
        },
        onError: (err: any) =>
          setFormError(err.message || "Gagal mereset password"),
      },
    );
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(newPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Reset Password</DialogTitle>
          <DialogDescription>
            Generate password baru untuk <strong>{pegawai?.namaLengkap}</strong>.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          {formError && (
            <p className="text-sm text-feedback-danger bg-feedback-danger-bg px-3 py-2 rounded-lg">
              {formError}
            </p>
          )}
          
          <div className="space-y-2">
            <Label>Password Baru</Label>
            <div className="flex gap-2">
              <Input
                value={newPassword}
                readOnly
                className="font-mono bg-muted"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={copyToClipboard}
                className="shrink-0 rounded-xl"
              >
                {copied ? <Check className="h-4 w-4 text-feedback-success" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-[10px] text-content-secondary">
              Salin password ini dan berikan kepada pegawai yang bersangkutan.
            </p>
          </div>
          
          <Button
            variant="outline"
            className="w-full rounded-xl"
            onClick={generatePassword}
          >
            Generate Ulang
          </Button>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="ghost"
            onClick={onClose}
            className="rounded-xl"
          >
            Batal
          </Button>
          <Button
            onClick={handleReset}
            disabled={resetPasswordMutation.isPending}
            className="rounded-xl"
          >
            {resetPasswordMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <KeyRound className="h-4 w-4 mr-2" />
            )}
            Simpan Password Baru
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
