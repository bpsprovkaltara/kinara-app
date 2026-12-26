"use client";


/**
 * Modul: Komponen: add-member-dialog.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/registry-ui/dialog";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Checkbox } from "@/presentation/components/registry-ui/checkbox";
import { ScrollArea } from "@/presentation/components/registry-ui/scroll-area";
import { AvatarInitials } from "./avatar-initials";
import {
  Search,
  UserPlus,
  UserMinus,
  Users2,
  CheckCircle2,
  Loader2,
  Crown,
  X,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";

interface Pegawai {
  id: string;
  nip: string;
  namaLengkap: string;
  jabatan: string;
}

interface AnggotaPreview {
  id: string;
  pegawai: {
    id: string;
    namaLengkap: string;
  };
  isKetua: boolean;
}

interface SelectedMember {
  pegawai: Pegawai;
  isKetua: boolean;
}

interface AddMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entityName: string;
  currentMembers: AnggotaPreview[];
  availablePegawai: Pegawai[];
  onAddMembers: (members: { pegawaiId: string; isKetua: boolean }[]) => Promise<void>;
  onRemoveMember?: (anggotaId: string) => Promise<void>;
  onToggleRole?: (anggotaId: string, isKetua: boolean) => Promise<void>;
  isLoading?: boolean;
  title?: string;
  description?: string;
  showRoleFeatures?: boolean;
  emptyMessage?: string;
}

/** Komponen: AddMemberDialog. */
export function AddMemberDialog({
  open,
  onOpenChange,
  entityName,
  currentMembers,
  availablePegawai,
  onAddMembers,
  onRemoveMember,
  onToggleRole,
  isLoading = false,
  title,
  description,
  showRoleFeatures = true,
  emptyMessage,
}: AddMemberDialogProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<SelectedMember[]>([]);
  const [showSuccess, setShowSuccess] = useState(false);
  const [errorHeader, setErrorHeader] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Filter pegawai berdasarkan search query
  const filteredPegawai = useMemo(() => {
    if (!searchQuery) return availablePegawai;
    const query = searchQuery.toLowerCase();
    return availablePegawai.filter(
      (p) =>
        p.namaLengkap.toLowerCase().includes(query) ||
        p.nip.toLowerCase().includes(query) ||
        p.jabatan.toLowerCase().includes(query)
    );
  }, [availablePegawai, searchQuery]);

  // Check if pegawai is selected
  const isSelected = (pegawaiId: string) => {
    return selectedMembers.some((m) => m.pegawai.id === pegawaiId);
  };

  // Toggle pegawai selection
  const togglePegawai = (pegawai: Pegawai) => {
    setSelectedMembers((prev) => {
      const exists = prev.find((m) => m.pegawai.id === pegawai.id);
      if (exists) {
        return prev.filter((m) => m.pegawai.id !== pegawai.id);
      }
      return [...prev, { pegawai, isKetua: false }];
    });
  };

  // Handle toggle ketua role for existing member
  const handleToggleRole = async (anggotaId: string, currentIsKetua: boolean) => {
    if (!onToggleRole) return;
    setTogglingId(anggotaId);
    try {
      await onToggleRole(anggotaId, !currentIsKetua);
    } catch {
      // Error handled by parent
    } finally {
      setTogglingId(null);
    }
  };

  // Handle remove existing member
  const handleRemoveMember = async (anggotaId: string) => {
    if (!onRemoveMember) return;
    setRemovingId(anggotaId);
    try {
      await onRemoveMember(anggotaId);
    } catch {
      // Error handled by parent
    } finally {
      setRemovingId(null);
    }
  };

  // Handle submit
  const handleSubmit = async () => {
    if (selectedMembers.length === 0) return;

    try {
      setErrorHeader(null);
      const membersToAdd = selectedMembers.map((m) => ({
        pegawaiId: m.pegawai.id,
        isKetua: m.isKetua,
      }));

      await onAddMembers(membersToAdd);

      // Show success feedback
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);

      // Reset selection
      setSelectedMembers([]);
      setSearchQuery("");
    } catch (error) {
      console.error("AddMemberDialog Error:", error);
      setErrorHeader(error instanceof Error ? error.message : "Gagal menambahkan anggota. Silakan coba lagi.");
    }
  };

  // Reset on close
  const handleClose = () => {
    setSelectedMembers([]);
    setSearchQuery("");
    setShowSuccess(false);
    setErrorHeader(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-3xl rounded-2xl max-h-[90vh] p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border-subtle">
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-content-secondary" />
            {title || "Tambah Anggota"}
          </DialogTitle>
          <DialogDescription>
            {description || (
              <>
                Pilih pegawai yang akan ditambahkan ke{" "}
                <span className="font-semibold text-foreground">{entityName}</span>
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 space-y-4">
          {/* Current Members */}
          {currentMembers.length > 0 && (
            <div className="bg-muted rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-content-secondary font-medium">
                  Anggota Saat Ini ({currentMembers.length})
                </p>
                {showRoleFeatures && onToggleRole && (
                  <p className="text-[10px] text-muted-foreground">
                    Klik nama untuk ubah role
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {currentMembers.map((a) => {
                  const isBusy = removingId === a.id || togglingId === a.id;
                  return (
                    <Badge
                      key={a.id}
                      variant={showRoleFeatures && a.isKetua ? "default" : "secondary"}
                      className={cn(
                        "text-xs gap-1 pr-1",
                        isBusy && "opacity-50"
                      )}
                    >
                      {showRoleFeatures && onToggleRole ? (
                        <button
                          type="button"
                          onClick={() => handleToggleRole(a.id, a.isKetua)}
                          disabled={isBusy}
                          className="flex items-center gap-1 hover:opacity-70 transition-opacity"
                          title={a.isKetua ? "Jadikan Anggota" : "Jadikan Ketua"}
                        >
                          {togglingId === a.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Crown className={cn(
                              "h-3 w-3",
                              a.isKetua ? "text-warning" : "text-muted-foreground"
                            )} />
                          )}
                          {a.pegawai.namaLengkap}
                        </button>
                      ) : (
                        <span className="flex items-center gap-1">
                          {showRoleFeatures && a.isKetua && <Crown className="h-3 w-3" />}
                          {a.pegawai.namaLengkap}
                        </span>
                      )}
                      {onRemoveMember && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(a.id)}
                          disabled={isBusy}
                          className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 transition-colors"
                          title={`Keluarkan ${a.pegawai.namaLengkap}`}
                        >
                          {removingId === a.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <X className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </Badge>
                  );
                })}
              </div>
            </div>
          )}

          {/* Error Message */}
          {errorHeader && (
            <div className="bg-destructive/10 border border-destructive/30 text-destructive px-4 py-3 rounded-xl text-sm flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <p>{errorHeader}</p>
            </div>
          )}

          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari berdasarkan nama, NIP, atau jabatan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 rounded-xl border-border"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-content-secondary transition-colors duration-fast ease-out"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Pegawai List */}
        <div className="px-6 pb-6">
          {availablePegawai.length === 0 ? (
            <div className="bg-warning-bg border border-warning/30 rounded-lg p-6 text-center">
              <Users2 className="h-12 w-12 text-content-accent mx-auto mb-3" />
              <p className="text-sm text-content-accent font-medium mb-1">
                Tidak Ada Pegawai Tersedia
              </p>
              <p className="text-xs text-content-accent">
                {emptyMessage || "Semua pegawai sudah menjadi anggota, atau belum ada data pegawai di sistem."}
              </p>
            </div>
          ) : filteredPegawai.length === 0 ? (
            <div className="bg-muted rounded-lg p-6 text-center">
              <Search className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-content-secondary font-medium mb-1">
                Tidak Ditemukan
              </p>
              <p className="text-xs text-muted-foreground">
                Tidak ada pegawai yang cocok dengan pencarian &quot;{searchQuery}&quot;
              </p>
            </div>
          ) : (
            <>
              <Label className="text-xs text-muted-foreground mb-2 block">
                Pilih Pegawai ({filteredPegawai.length})
              </Label>
              <ScrollArea className="h-[300px] rounded-lg border border-border">
                <div className="p-2 space-y-1">
                  {filteredPegawai.map((pegawai) => {
                    const selected = isSelected(pegawai.id);
                    const alreadyJoined = currentMembers.some((m: any) => m.pegawai.id === pegawai.id);
                    
                    return (
                      <button
                        key={pegawai.id}
                        type="button"
                        onClick={() => !alreadyJoined && togglePegawai(pegawai)}
                        disabled={alreadyJoined}
                        className={cn(
                          "w-full flex items-center gap-3 p-3 rounded-lg transition-[color,background-color,border-color,box-shadow] duration-fast ease-out text-left",
                          selected
                            ? "bg-success-bg border-2 border-success/30"
                            : "bg-card hover:bg-muted border-2 border-transparent",
                          alreadyJoined && "opacity-60 cursor-not-allowed bg-muted border-border-subtle"
                        )}
                      >
                        <div
                          className={cn(
                            "flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors",
                            selected
                              ? "bg-success border-success"
                              : "border-border-strong",
                            alreadyJoined && "bg-muted border-border-strong"
                          )}
                        >
                          {selected && (
                            <CheckCircle2 className="h-4 w-4 text-success-foreground" />
                          )}
                        </div>
                        <AvatarInitials
                          name={pegawai.namaLengkap}
                          size="md"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-foreground truncate">
                              {pegawai.namaLengkap}
                            </p>
                            {alreadyJoined && (
                              <Badge variant="outline" className="text-[10px] py-0 h-4 bg-muted text-content-secondary border-border">
                                Sudah Bergabung
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-content-secondary font-mono">
                              {pegawai.nip}
                            </span>
                            <span className="text-xs text-muted-foreground">•</span>
                            <span className="text-xs text-muted-foreground truncate">
                              {pegawai.jabatan}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
            </>
          )}
        </div>

        <DialogFooter className="px-6 pb-6 pt-2 border-t border-border-subtle">
          {showSuccess && (
            <div className="flex items-center gap-1.5 text-success mr-auto">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-sm font-medium">Berhasil ditambahkan!</span>
            </div>
          )}
          <Button variant="ghost" onClick={handleClose} disabled={isLoading}>
            {selectedMembers.length > 0 ? "Selesai" : "Batal"}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={selectedMembers.length === 0 || isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Menambahkan...
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4 mr-2" />
                Tambah {selectedMembers.length > 0 && `(${selectedMembers.length})`}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
