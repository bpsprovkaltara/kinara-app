import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createTaskItemSchema, type CreateTaskItemInput } from "@/shared/validations/task-item.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import { cn } from "@/shared/utils/cn";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/presentation/components/ui/dialog";
import { Label } from "@/presentation/components/ui/label";
import { Input } from "@/presentation/components/ui/input";
import { Button } from "@/presentation/components/ui/button";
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
import {
  useCreateTaskItem,
  useBulkCreateTaskItem,
} from "@/presentation/hooks/use-task-item";
import { ListTodo, Users2, Loader2 } from "lucide-react";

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

export function AssignTaskDialog({
  open,
  onOpenChange,
  mode,
  rkAnggotaList,
  selectedRKAnggotaId,
}: AssignTaskDialogProps) {
  const createMutation = useCreateTaskItem();
  const bulkCreateMutation = useBulkCreateTaskItem();

  const isPending = createMutation.isPending || bulkCreateMutation.isPending;

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateTaskItemInput>({
    resolver: zodResolver(createTaskItemSchema),
    defaultValues: {
      name: "",
      description: "",
      status: "TODO",
      rkAnggotaId: selectedRKAnggotaId || "",
      jumlahTarget: 0,
    },
  });

  const [selectedRKIds, setSelectedRKIds] = useState<string[]>([]);

  function resetForm() {
    reset({
      name: "",
      description: "",
      status: "TODO",
      rkAnggotaId: selectedRKAnggotaId || "",
      jumlahTarget: 0,
    });
    setSelectedRKIds([]);
  }

  function handleOpenChange(value: boolean) {
    if (!value) {
      resetForm();
    } else {
      if (mode === "bulk") {
        setSelectedRKIds(rkAnggotaList.map((rk) => rk.id));
      }
      if (selectedRKAnggotaId) {
        setValue("rkAnggotaId", selectedRKAnggotaId);
      }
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

  const onFormSubmit = handleSubmit(async (values) => {
    try {
      if (mode === "individual" && selectedRKAnggotaId) {
        await createMutation.mutateAsync({
          ...values,
          rkAnggotaId: selectedRKAnggotaId,
        });
      } else if (mode === "bulk") {
        if (selectedRKIds.length === 0) return;
        const tasks = selectedRKIds.map((rkAnggotaId) => ({
          ...values,
          rkAnggotaId,
        }));
        await bulkCreateMutation.mutateAsync({ tasks });
      }
      handleOpenChange(false);
    } catch {
      // Error handled by mutation state
    }
  });

  const selectedRK = rkAnggotaList.find(
    (rk) => rk.id === selectedRKAnggotaId,
  );

  const isError = createMutation.isError || bulkCreateMutation.isError;
  const taskName = watch("name");
  const isFormValid =
    taskName?.trim().length > 0 &&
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

        <form onSubmit={onFormSubmit} className="space-y-4 py-2">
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
              className={cn("rounded-xl border-warm-200", errors.name && "border-red-400")}
              {...register("name")}
            />
            <FormError message={errors.name?.message} />
          </div>

          <div>
            <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
            <textarea
              rows={3}
              placeholder="Deskripsi task (opsional)"
              className="w-full px-4 py-2.5 rounded-xl border border-warm-200 text-sm text-navy-900 placeholder:text-navy-300 hover:border-navy-200 focus:border-ring focus:ring-1 focus:ring-ring outline-none transition-all resize-none"
              {...register("description")}
            />
            <FormError message={errors.description?.message} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">Status</Label>
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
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
                )}
              />
              <FormError message={errors.status?.message} />
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Bobot (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                placeholder="0-100"
                className="rounded-xl border-warm-200"
                {...register("jumlahTarget")}
              />
              <FormError message={errors.jumlahTarget?.message} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-navy-700 mb-1.5">Tanggal Mulai</Label>
              <Controller
                name="startDate"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    date={field.value as Date | undefined}
                    onSelect={field.onChange}
                    className="rounded-xl border-warm-200"
                  />
                )}
              />
              <FormError message={errors.startDate?.message} />
            </div>
            <div>
              <Label className="text-navy-700 mb-1.5">Tanggal Selesai</Label>
              <Controller
                name="dueDate"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    date={field.value as Date | undefined}
                    onSelect={field.onChange}
                    className="rounded-xl border-warm-200"
                  />
                )}
              />
              <FormError message={errors.dueDate?.message} />
            </div>
          </div>

          {isError && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              Gagal membuat task. Silakan coba lagi.
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleOpenChange(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isPending || !isFormValid}
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Menyimpan...
                </>
              ) : mode === "individual" ? (
                "Buat Task"
              ) : (
                `Assign ke ${selectedRKIds.length} Anggota`
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
