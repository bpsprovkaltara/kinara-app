"use client";

import { useState } from "react";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Checkbox } from "@/presentation/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Loader2, ListTodo, Users2 } from "lucide-react";
import {
  useCreateTaskItem,
  useBulkCreateTaskItem,
} from "@/presentation/hooks/use-task-item";

interface RKAnggotaItem {
  id: string;
  code: string;
  name: string;
  pegawaiId: string;
  pegawai?: {
    namaLengkap: string;
    nip?: string;
  };
}

interface AssignTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "individual" | "bulk";
  rkAnggotaList: RKAnggotaItem[];
  selectedRKAnggotaId?: string;
}

type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "BLOCKED";

const INITIAL_FORM = {
  name: "",
  description: "",
  status: "TODO" as TaskStatus,
  bobot: "",
  startDate: undefined as Date | undefined,
  dueDate: undefined as Date | undefined,
};

export function AssignTaskDialog({
  open,
  onOpenChange,
  mode,
  rkAnggotaList,
  selectedRKAnggotaId,
}: AssignTaskDialogProps) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [selectedRKIds, setSelectedRKIds] = useState<string[]>([]);

  const createMutation = useCreateTaskItem();
  const bulkCreateMutation = useBulkCreateTaskItem();

  const isPending = createMutation.isPending || bulkCreateMutation.isPending;

  function resetForm() {
    setForm(INITIAL_FORM);
    setSelectedRKIds([]);
  }

  function handleOpenChange(value: boolean) {
    if (!value) {
      resetForm();
    } else if (mode === "bulk") {
      setSelectedRKIds(rkAnggotaList.map((rk) => rk.id));
    }
    onOpenChange(value);
  }

  function toggleRKAnggota(id: string) {
    setSelectedRKIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function toggleAll() {
    if (selectedRKIds.length === rkAnggotaList.length) {
      setSelectedRKIds([]);
    } else {
      setSelectedRKIds(rkAnggotaList.map((rk) => rk.id));
    }
  }

  async function handleSubmit() {
    if (!form.name.trim()) return;

    const taskData = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      status: form.status,
      bobot: form.bobot ? Number(form.bobot) : undefined,
      startDate: form.startDate
        ? format(form.startDate, "yyyy-MM-dd")
        : undefined,
      dueDate: form.dueDate ? format(form.dueDate, "yyyy-MM-dd") : undefined,
    };

    try {
      if (mode === "individual" && selectedRKAnggotaId) {
        await createMutation.mutateAsync({
          rkAnggotaId: selectedRKAnggotaId,
          ...taskData,
        });
      } else if (mode === "bulk") {
        if (selectedRKIds.length === 0) return;
        const tasks = selectedRKIds.map((rkAnggotaId) => ({
          rkAnggotaId,
          ...taskData,
        }));
        await bulkCreateMutation.mutateAsync({ tasks });
      }
      handleOpenChange(false);
    } catch {
      // Error handled by mutation state
    }
  }

  const selectedRK = rkAnggotaList.find(
    (rk) => rk.id === selectedRKAnggotaId,
  );

  const isError = createMutation.isError || bulkCreateMutation.isError;
  const isFormValid =
    form.name.trim().length > 0 &&
    (mode === "individual"
      ? !!selectedRKAnggotaId
      : selectedRKIds.length > 0);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === "individual" ? (
              <>
                <ListTodo className="h-5 w-5 text-navy-600" />
                Tambah Task
              </>
            ) : (
              <>
                <Users2 className="h-5 w-5 text-navy-600" />
                Assign Task ke Anggota
              </>
            )}
          </DialogTitle>
          <DialogDescription>
            {mode === "individual"
              ? `Buat task baru untuk ${selectedRK?.pegawai?.namaLengkap || "anggota"}.`
              : "Buat task yang sama untuk beberapa anggota sekaligus."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Individual mode: show target member */}
          {mode === "individual" && selectedRK && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-warm-50 border border-warm-200">
              <AvatarInitials
                name={selectedRK.pegawai?.namaLengkap || "?"}
                size="sm"
              />
              <div>
                <p className="text-sm font-medium text-navy-900">
                  {selectedRK.pegawai?.namaLengkap}
                </p>
                <p className="text-xs text-navy-400">
                  {selectedRK.code} - {selectedRK.name}
                </p>
              </div>
            </div>
          )}

          {/* Bulk mode: member selection */}
          {mode === "bulk" && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-navy-700">Pilih Anggota</Label>
                <button
                  type="button"
                  onClick={toggleAll}
                  className="text-xs text-navy-500 hover:text-navy-700 underline"
                >
                  {selectedRKIds.length === rkAnggotaList.length
                    ? "Hapus Semua"
                    : "Pilih Semua"}
                </button>
              </div>
              <div className="border border-warm-200 rounded-xl max-h-48 overflow-y-auto">
                {rkAnggotaList.length === 0 ? (
                  <p className="text-sm text-navy-400 p-3 text-center">
                    Belum ada RK Anggota.
                  </p>
                ) : (
                  rkAnggotaList.map((rk) => (
                    <label
                      key={rk.id}
                      className="flex items-center gap-3 px-3 py-2.5 hover:bg-warm-50 cursor-pointer border-b border-warm-100 last:border-b-0 transition-colors"
                    >
                      <Checkbox
                        checked={selectedRKIds.includes(rk.id)}
                        onCheckedChange={() => toggleRKAnggota(rk.id)}
                      />
                      <AvatarInitials
                        name={rk.pegawai?.namaLengkap || "?"}
                        size="sm"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-navy-900 truncate">
                          {rk.pegawai?.namaLengkap || "-"}
                        </p>
                        <p className="text-xs text-navy-400 truncate">
                          {rk.code} - {rk.name}
                        </p>
                      </div>
                    </label>
                  ))
                )}
              </div>
              {selectedRKIds.length > 0 && (
                <p className="text-xs text-navy-500 mt-1.5">
                  {selectedRKIds.length} dari {rkAnggotaList.length} anggota
                  dipilih
                </p>
              )}
            </div>
          )}

          {/* Task form fields */}
          <div>
            <Label className="text-navy-700 mb-1.5">
              Nama Task <span className="text-red-500">*</span>
            </Label>
            <Input
              placeholder="Contoh: Laporan Bulanan"
              className="rounded-xl border-warm-200"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi task (opsional)"
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">Status</Label>
              <Select
                value={form.status}
                onValueChange={(v: string) =>
                  setForm({ ...form, status: v as TaskStatus })
                }
              >
                <SelectTrigger className="rounded-xl border-warm-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODO">Todo</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="DONE">Done</SelectItem>
                  <SelectItem value="BLOCKED">Blocked</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Bobot (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                placeholder="0-100"
                className="rounded-xl border-warm-200"
                value={form.bobot}
                onChange={(e) => setForm({ ...form, bobot: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">Tanggal Mulai</Label>
              <DatePicker
                date={form.startDate}
                onSelect={(date) => setForm({ ...form, startDate: date })}
                className="rounded-xl border-warm-200"
              />
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Tanggal Selesai</Label>
              <DatePicker
                date={form.dueDate}
                onSelect={(date) => setForm({ ...form, dueDate: date })}
                className="rounded-xl border-warm-200"
              />
            </div>
          </div>

          {isError && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              Gagal membuat task. Silakan coba lagi.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => handleOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isPending || !isFormValid}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan...
              </>
            ) : mode === "individual" ? (
              "Buat Task"
            ) : (
              `Assign ke ${selectedRKIds.length} Anggota`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
