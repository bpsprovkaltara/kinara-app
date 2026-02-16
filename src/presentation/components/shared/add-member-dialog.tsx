"use client";

import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/ui/dialog";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Badge } from "@/presentation/components/ui/badge";
import { Checkbox } from "@/presentation/components/ui/checkbox";
import { ScrollArea } from "@/presentation/components/ui/scroll-area";
import { AvatarInitials } from "./avatar-initials";
import {
  Search,
  UserPlus,
  Users2,
  CheckCircle2,
  Loader2,
  Crown,
  User,
  X,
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
  timName: string;
  currentMembers: AnggotaPreview[];
  availablePegawai: Pegawai[];
  onAddMembers: (members: { pegawaiId: string; isKetua: boolean }[]) => Promise<void>;
  isLoading?: boolean;
}

export function AddMemberDialog({
  open,
  onOpenChange,
  timName,
  currentMembers,
  availablePegawai,
  onAddMembers,
  isLoading = false,
}: AddMemberDialogProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<SelectedMember[]>([]);
  const [showSuccess, setShowSuccess] = useState(false);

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

  // Toggle ketua role
  const toggleKetuaRole = (pegawaiId: string) => {
    setSelectedMembers((prev) =>
      prev.map((m) =>
        m.pegawai.id === pegawaiId ? { ...m, isKetua: !m.isKetua } : m
      )
    );
  };

  // Remove from selection
  const removeFromSelection = (pegawaiId: string) => {
    setSelectedMembers((prev) =>
      prev.filter((m) => m.pegawai.id !== pegawaiId)
    );
  };

  // Handle submit
  const handleSubmit = async () => {
    if (selectedMembers.length === 0) return;

    try {
      const membersToAdd = selectedMembers.map((m) => ({
        pegawaiId: m.pegawai.id,
        isKetua: m.isKetua,
      }));

      await onAddMembers(membersToAdd);

      // Show success feedback
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 2000);

      // Reset selection
      setSelectedMembers([]);
      setSearchQuery("");
    } catch (error) {
      // Error handled by parent
    }
  };

  // Reset on close
  const handleClose = () => {
    setSelectedMembers([]);
    setSearchQuery("");
    setShowSuccess(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-3xl rounded-2xl max-h-[90vh] p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-warm-100">
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-navy-600" />
            Tambah Anggota Tim
          </DialogTitle>
          <DialogDescription>
            Pilih pegawai yang akan ditambahkan ke tim{" "}
            <span className="font-semibold text-navy-900">{timName}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 space-y-4">
          {/* Current Members Summary */}
          {currentMembers.length > 0 && (
            <div className="bg-navy-50 rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-navy-600 font-medium">
                  Anggota Saat Ini ({currentMembers.length})
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {currentMembers.slice(0, 10).map((a) => (
                  <Badge
                    key={a.id}
                    variant={a.isKetua ? "default" : "secondary"}
                    className="text-xs"
                  >
                    {a.isKetua && <Crown className="h-3 w-3 mr-1" />}
                    {a.pegawai.namaLengkap}
                  </Badge>
                ))}
                {currentMembers.length > 10 && (
                  <Badge variant="outline" className="text-xs">
                    +{currentMembers.length - 10} lainnya
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* Selected Members Preview */}
          {selectedMembers.length > 0 && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-emerald-700 font-medium">
                  Akan Ditambahkan ({selectedMembers.length})
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs text-emerald-700 hover:text-emerald-800"
                  onClick={() => setSelectedMembers([])}
                >
                  Bersihkan Semua
                </Button>
              </div>
              <div className="space-y-1.5">
                {selectedMembers.map((member) => (
                  <div
                    key={member.pegawai.id}
                    className="flex items-center justify-between bg-white rounded-md px-3 py-2"
                  >
                    <div className="flex items-center gap-2 flex-1">
                      <AvatarInitials
                        name={member.pegawai.namaLengkap}
                        size="sm"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-navy-900 truncate">
                          {member.pegawai.namaLengkap}
                        </p>
                        <p className="text-xs text-navy-500">
                          {member.pegawai.jabatan}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleKetuaRole(member.pegawai.id)}
                        className={cn(
                          "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors",
                          member.isKetua
                            ? "bg-amber-100 text-amber-700 hover:bg-amber-200"
                            : "bg-navy-100 text-navy-600 hover:bg-navy-200"
                        )}
                      >
                        {member.isKetua ? (
                          <>
                            <Crown className="h-3 w-3" />
                            Ketua
                          </>
                        ) : (
                          <>
                            <User className="h-3 w-3" />
                            Anggota
                          </>
                        )}
                      </button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-red-400 hover:text-red-600 hover:bg-red-50"
                        onClick={() => removeFromSelection(member.pegawai.id)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
            <Input
              placeholder="Cari berdasarkan nama, NIP, atau jabatan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 rounded-xl border-warm-200"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Pegawai List */}
        <div className="px-6 pb-6">
          {availablePegawai.length === 0 ? (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-center">
              <Users2 className="h-12 w-12 text-amber-600 mx-auto mb-3" />
              <p className="text-sm text-amber-800 font-medium mb-1">
                Tidak Ada Pegawai Tersedia
              </p>
              <p className="text-xs text-amber-700">
                Semua pegawai sudah menjadi anggota tim ini, atau belum ada
                data pegawai di sistem.
              </p>
            </div>
          ) : filteredPegawai.length === 0 ? (
            <div className="bg-navy-50 rounded-lg p-6 text-center">
              <Search className="h-12 w-12 text-navy-400 mx-auto mb-3" />
              <p className="text-sm text-navy-600 font-medium mb-1">
                Tidak Ditemukan
              </p>
              <p className="text-xs text-navy-500">
                Tidak ada pegawai yang cocok dengan pencarian &quot;{searchQuery}&quot;
              </p>
            </div>
          ) : (
            <>
              <Label className="text-xs text-navy-500 mb-2 block">
                Pilih Pegawai ({filteredPegawai.length})
              </Label>
              <ScrollArea className="h-[300px] rounded-lg border border-warm-200">
                <div className="p-2 space-y-1">
                  {filteredPegawai.map((pegawai) => {
                    const selected = isSelected(pegawai.id);
                    return (
                      <button
                        key={pegawai.id}
                        type="button"
                        onClick={() => togglePegawai(pegawai)}
                        className={cn(
                          "w-full flex items-center gap-3 p-3 rounded-lg transition-all text-left",
                          selected
                            ? "bg-emerald-50 border-2 border-emerald-300"
                            : "bg-white hover:bg-warm-50 border-2 border-transparent"
                        )}
                      >
                        <div
                          className={cn(
                            "flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors",
                            selected
                              ? "bg-emerald-500 border-emerald-500"
                              : "border-warm-300"
                          )}
                        >
                          {selected && (
                            <CheckCircle2 className="h-4 w-4 text-white" />
                          )}
                        </div>
                        <AvatarInitials
                          name={pegawai.namaLengkap}
                          size="md"
                        />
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
              </ScrollArea>
            </>
          )}
        </div>

        {/* Success Feedback */}
        {showSuccess && (
          <div className="px-6 pb-2">
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-sm font-medium">
                Anggota berhasil ditambahkan!
              </span>
            </div>
          </div>
        )}

        <DialogFooter className="px-6 pb-6 pt-2 border-t border-warm-100">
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
