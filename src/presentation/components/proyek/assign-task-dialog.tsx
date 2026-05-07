"use client";

/**
 * AssignTaskDialog (stub)
 *
 * UI dialog assign Aktivitas dirombak setelah refactor Kegiatan + Aktivitas.
 * Stub ini menjaga import tetap valid sembari UI baru di-rebuild.
 */

interface AssignTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "single" | "bulk";
  rkAnggotaList: any[];
  selectedRKAnggotaId?: string;
}

export function AssignTaskDialog(_props: AssignTaskDialogProps) {
  return null;
}
