"use client";


/**
 * Modul: Komponen: assign-task-dialog.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { Button } from "@/presentation/components/registry-ui/button";
import { Label } from "@/presentation/components/registry-ui/label";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Loader2, X, UserPlus, Check } from "lucide-react";
import { useKegiatanList, useAssignRKAnggota } from "@/presentation/hooks/use-kegiatan";
import { useParams } from "next/navigation";

interface AssignTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "single" | "bulk";
  rkAnggotaList: any[];
  selectedRKAnggotaId?: string;
}

/** Komponen: AssignTaskDialog. */
export function AssignTaskDialog({
  open,
  onOpenChange,
  mode,
  rkAnggotaList,
  selectedRKAnggotaId,
}: AssignTaskDialogProps) {
  const params = useParams();
  const proyekId = params.id as string;

  const { data: kegiatanRes, isLoading: isLoadingKegiatan } = useKegiatanList({ proyekId });
  const kegiatanList = kegiatanRes?.data ?? [];

  const assignMutation = useAssignRKAnggota();

  const [selectedKegiatanId, setSelectedKegiatanId] = useState<string>("");
  const [selectedRKAIds, setSelectedRKAIds] = useState<string[]>([]);

  // Initialize selectedRKAIds if in single mode
  useMemo(() => {
    if (open && mode === "single" && selectedRKAnggotaId) {
      setSelectedRKAIds([selectedRKAnggotaId]);
    } else if (open && mode === "bulk") {
      setSelectedRKAIds([]);
    }
  }, [open, mode, selectedRKAnggotaId]);

  const handleToggleRKA = (id: string) => {
    if (mode === "single") return;
    setSelectedRKAIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleAssign = async () => {
    if (!selectedKegiatanId || selectedRKAIds.length === 0) return;
    try {
      await assignMutation.mutateAsync({
        kegiatanId: selectedKegiatanId,
        rkAnggotaIds: selectedRKAIds,
      });
      onOpenChange(false);
      setSelectedKegiatanId("");
      setSelectedRKAIds([]);
    } catch (error) {
      console.error("Failed to assign:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Tugaskan ke Kegiatan</DialogTitle>
          <DialogDescription>
            Hubungkan Rencana Kinerja Anggota dengan Kegiatan yang sesuai.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Pilih Kegiatan <span className="text-destructive">*</span></Label>
            <Select value={selectedKegiatanId} onValueChange={setSelectedKegiatanId}>
              <SelectTrigger className="rounded-xl border-border">
                <SelectValue placeholder={isLoadingKegiatan ? "Memuat kegiatan..." : "Pilih Kegiatan"} />
              </SelectTrigger>
              <SelectContent>
                {kegiatanList.map((k: any) => (
                  <SelectItem key={k.id} value={k.id}>
                    {k.code} — {k.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>
              {mode === "bulk" ? "Pilih RK Anggota" : "RK Anggota Terpilih"} <span className="text-destructive">*</span>
            </Label>
            <div className="border border-border rounded-xl p-2 max-h-48 overflow-y-auto space-y-1">
              {rkAnggotaList.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">Belum ada RK Anggota di proyek ini.</p>
              ) : (
                rkAnggotaList.map((rka) => {
                  const isSelected = selectedRKAIds.includes(rka.id);
                  const isDisabled = mode === "single" && rka.id !== selectedRKAnggotaId;
                  
                  if (isDisabled) return null;

                  return (
                    <div
                      key={rka.id}
                      onClick={() => !isDisabled && handleToggleRKA(rka.id)}
                      className={`
                        flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors
                        ${isSelected ? "bg-muted text-foreground" : "hover:bg-muted/50 text-foreground"}
                        ${isDisabled ? "opacity-50 cursor-not-allowed" : ""}
                      `}
                    >
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">{rka.name}</span>
                        <span className="text-[10px] text-muted-foreground">{rka.code}</span>
                      </div>
                      {isSelected && <Check className="h-4 w-4 text-muted-foreground" />}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            onClick={handleAssign}
            disabled={!selectedKegiatanId || selectedRKAIds.length === 0 || assignMutation.isPending}
            className="rounded-xl"
          >
            {assignMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4 mr-2" />
            )}
            Tugaskan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
