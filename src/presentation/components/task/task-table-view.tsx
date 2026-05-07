
import { format } from "date-fns";

import { useState, useMemo } from "react";
import {
  Check,
  ChevronDown,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { Badge } from "@/presentation/components/ui/badge";
import { Button } from "@/presentation/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/presentation/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { Checkbox } from "@/presentation/components/ui/checkbox";
import { Combobox } from "@/presentation/components/ui/combobox";
import { id } from "date-fns/locale";
import { 
  TASK_STATUS_OPTIONS, 
  JENIS_TASK_LABELS, 
  SATUAN_TARGET_OPTIONS,
  SATUAN_TARGET_LABELS 
} from "@/shared/constants/task.constants";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createTaskItemSchema, type CreateTaskItemInput } from "@/shared/validations/task-item.validation";

type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "BLOCKED";

function formatDate(date?: Date | string | null): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, "d MMM yyyy", { locale: id });
}

interface TaskTableViewProps {
  tasks: any[];
  rkAnggotaList: any[];
  isLoading: boolean;
  total?: number;
  viewScope?: "personal" | "team";
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
  onStatusChange: (taskId: string, newStatus: string) => void;
  onCreate: (data: Record<string, unknown>) => Promise<void>;
  onBulkUpdateStatus?: (ids: string[], status: string) => Promise<void>;
  onBulkDelete?: (ids: string[]) => Promise<void>;
}

// --- Inline Status Dropdown ---
function StatusCell({
  task,
  onStatusChange,
}: {
  task: any;
  onStatusChange: (taskId: string, newStatus: string) => void;
}) {
  const current = task.status as TaskStatus;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="group flex items-center gap-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-400 focus-visible:ring-offset-1 transition-all hover:bg-navy-50 pr-1"
          title="Klik untuk mengubah status"
        >
          <StatusBadge status={current} />
          <ChevronDown className="h-3 w-3 text-navy-400 opacity-40 group-hover:opacity-100 transition-opacity -ml-0.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-40">
        {TASK_STATUS_OPTIONS.map((opt) => (
          <DropdownMenuItem
            key={opt.value}
            className="flex items-center gap-2 cursor-pointer"
            onSelect={() => {
              if (opt.value !== current) onStatusChange(task.id, opt.value);
            }}
          >
            <span className={cn("w-2 h-2 rounded-full flex-shrink-0", opt.dot)} />
            <span className="text-sm">{opt.label}</span>
            {opt.value === current && (
              <Check className="h-3.5 w-3.5 ml-auto text-navy-500" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// --- Inline Quick-Add Row ---
function InlineAddRow({
  rkAnggotaList,
  viewScope = "personal",
  onCreate,
}: {
  rkAnggotaList: any[];
  viewScope?: "personal" | "team";
  onCreate: (data: Record<string, unknown>) => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    control,
    reset,
    setFocus,
    formState: { isSubmitting, errors },
  } = useForm<CreateTaskItemInput>({
    resolver: zodResolver(createTaskItemSchema),
    defaultValues: {
      name: "",
      rkAnggotaId: rkAnggotaList.length === 1 ? rkAnggotaList[0].id : "",
      status: "TODO",
      satuanTarget: "DOKUMEN",
    },
  });

  function resetForm() {
    reset({
      name: "",
      rkAnggotaId: rkAnggotaList.length === 1 ? rkAnggotaList[0].id : "",
      status: "TODO",
      satuanTarget: "DOKUMEN",
    });
    setTimeout(() => setFocus("name"), 0);
  }

  const submit = handleSubmit(async (values) => {
    try {
      await onCreate(values as any);
      resetForm();
    } catch (err: any) {
      // Error handled by UI or mutation
    }
  });

  const inputClass =
    "w-full text-sm text-navy-900 placeholder:text-navy-300 bg-transparent border-0 outline-none focus:ring-0 disabled:opacity-50";

  const rkOptions = useMemo(() => 
    rkAnggotaList.map((rk: any) => ({
      value: rk.id,
      label: rk.code,
      description: `${rk.name}${rk.pegawai?.namaLengkap ? ` (${rk.pegawai.namaLengkap})` : ""}`
    })), [rkAnggotaList]);

  return (
    <>
      <TableRow className="bg-white border-b border-warm-100 hover:bg-transparent">
        <TableCell className="w-12 px-4" />
        <TableCell className="px-4 py-2 focus-within:ring-0">
          <input 
            {...register("name")} 
            autoFocus 
            disabled={isSubmitting} 
            onKeyDown={(e) => { 
              if (e.key === "Enter") submit(); 
              if (e.key === "Escape") resetForm(); 
            }} 
            placeholder="Ketik tugas baru di sini..." 
            className={cn(inputClass, "font-medium", errors.name && "text-red-600 placeholder:text-red-300")} 
          />
        </TableCell>
        <TableCell className="px-6 py-2.5">
          <Controller 
            name="rkAnggotaId" 
            control={control} 
            render={({ field }) => (
              <Combobox
                options={rkOptions}
                value={field.value}
                onValueChange={field.onChange}
                disabled={isSubmitting}
                placeholder="Pilih RK..."
                searchPlaceholder="Cari kode/nama RK..."
                className={cn(
                  "h-8 border-warm-200 rounded-lg text-xs bg-white/50 hover:bg-white transition-colors",
                  errors.rkAnggotaId && "border-red-400"
                )}
              />
            )}
          />
        </TableCell>
        {viewScope === "team" && <TableCell className="px-6 py-2.5" />}
        <TableCell className="px-6 py-2.5">
          <Controller name="jenisTask" control={control} render={({ field }) => ( <Select value={field.value} onValueChange={field.onChange} disabled={isSubmitting} > <SelectTrigger className="h-8 border-warm-200 rounded-lg text-xs bg-white/50 hover:bg-white transition-colors"> <SelectValue placeholder="Jenis..." /> </SelectTrigger> <SelectContent> {Object.entries(JENIS_TASK_LABELS).map(([value, label]) => ( <SelectItem key={value} value={value} className="text-xs"> {label} </SelectItem> ))} </SelectContent> </Select> )} />
        </TableCell>
        <TableCell className="px-6 py-2.5">
          <div className="flex items-center gap-1">
            <input type="number" {...register("jumlahTarget")} placeholder="Qty" className="w-12 text-xs bg-white/50 border border-warm-200 rounded px-1.5 py-1 outline-none transition-colors hover:bg-white focus:bg-white" />
            <Controller name="satuanTarget" control={control} render={({ field }) => ( <Select value={field.value} onValueChange={field.onChange} disabled={isSubmitting} > <SelectTrigger className="h-7 w-20 border-warm-200 rounded text-[10px] bg-white/50 hover:bg-white"> <SelectValue placeholder="Unit" /> </SelectTrigger> <SelectContent> {SATUAN_TARGET_OPTIONS.map((opt) => ( <SelectItem key={opt.value} value={opt.value} className="text-[10px]"> {opt.label} </SelectItem> ))} </SelectContent> </Select> )} />
          </div>
        </TableCell>
        <TableCell className="px-6 py-2.5">
          <Controller name="dueDate" control={control} render={({ field }) => ( <DatePicker date={field.value ? new Date(field.value) : undefined} onSelect={(date) => field.onChange(date ? format(date, "yyyy-MM-dd") : undefined)} formatStr="d MMM yyyy" className="w-[130px] text-xs h-7 border-none shadow-none px-2 bg-transparent hover:bg-white/50 focus:bg-white transition-colors" placeholder="Tenggat..." disabled={isSubmitting} /> )} />
        </TableCell>
        <TableCell className="px-4 py-2 text-right">
          <div className="flex items-center gap-1">
            <Button size="icon" className="h-7 w-7 bg-navy-800 hover:bg-navy-700" disabled={isSubmitting} onClick={submit} title="Simpan (Enter)" > {isSubmitting ? ( <Loader2 className="h-3.5 w-3.5 animate-spin" /> ) : ( <Check className="h-3.5 w-3.5" /> )} </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={isSubmitting} onClick={resetForm} title="Reset (Esc)" > <X className="h-3.5 w-3.5 text-navy-400" /> </Button>
          </div>
        </TableCell>
      </TableRow>

      {/* Error row */}
      {(errors.name || errors.rkAnggotaId) && (
        <TableRow className="bg-red-50 hover:bg-red-50"><TableCell colSpan={viewScope === "team" ? 8 : 7} className="px-6 py-2 text-xs text-red-600">{errors.name?.message || errors.rkAnggotaId?.message}</TableCell></TableRow>
      )}
    </>
  );
}

export function TaskTableView({
  tasks,
  rkAnggotaList,
  isLoading,
  total,
  viewScope = "personal",
  onEdit,
  onDelete,
  onStatusChange,
  onCreate,
  onBulkUpdateStatus,
  onBulkDelete,
}: TaskTableViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkLoading, setIsBulkLoading] = useState(false);

  const allSelected = tasks.length > 0 && selectedIds.length === tasks.length;
  const someSelected = selectedIds.length > 0 && selectedIds.length < tasks.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(tasks.map((t) => t.id));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleBulkStatus = async (status: string) => {
    if (!onBulkUpdateStatus) return;
    setIsBulkLoading(true);
    try {
      await onBulkUpdateStatus(selectedIds, status);
      setSelectedIds([]);
    } finally {
      setIsBulkLoading(false);
    }
  };

  const handleBulkDeleteAction = async () => {
    if (!onBulkDelete || !confirm(`Hapus ${selectedIds.length} task terpilih?`)) return;
    setIsBulkLoading(true);
    try {
      await onBulkDelete(selectedIds);
      setSelectedIds([]);
    } finally {
      setIsBulkLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-warm-200 rounded-xl p-24 shadow-sm">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="relative">
            <div className="h-12 w-12 rounded-full border-4 border-navy-50 border-t-navy-600 animate-spin" />
          </div>
          <div className="flex flex-col items-center gap-1">
            <p className="text-sm font-semibold text-navy-900">Menyiapkan Data Task</p>
            <p className="text-xs text-navy-400">Mohon tunggu sebentar...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-warm-200 rounded-xl overflow-hidden relative">
      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="absolute top-0 left-0 right-0 z-20 bg-navy-800 text-white px-6 py-2.5 flex items-center justify-between animate-in slide-in-from-top duration-300">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium">
              {selectedIds.length} task terpilih
            </span>
            <div className="h-4 w-px bg-navy-600 mx-2" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="text-white hover:bg-navy-700 h-8 gap-2">
                  Ubah Status
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {TASK_STATUS_OPTIONS.map((opt) => (
                  <DropdownMenuItem key={opt.value} onSelect={() => handleBulkStatus(opt.value)}>
                    <span className={cn("w-2 h-2 rounded-full mr-2", opt.dot)} />
                    {opt.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button 
              variant="ghost" 
              size="sm" 
              className="text-red-300 hover:text-red-200 hover:bg-red-900/30 h-8 gap-2"
              onClick={handleBulkDeleteAction}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </Button>
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-white/60 hover:text-white"
            onClick={() => setSelectedIds([])}
          >
            Batal
          </Button>
          {isBulkLoading && (
            <div className="absolute inset-0 bg-navy-800/50 flex items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-transparent hover:bg-transparent border-b border-warm-200">
              <TableHead className="w-12 px-4 text-center">
                <Checkbox 
                  checked={allSelected || (someSelected ? "indeterminate" : false)} 
                  onCheckedChange={toggleAll} 
                  className="border-warm-300 data-[state=checked]:bg-navy-800 data-[state=checked]:border-navy-800" 
                />
              </TableHead>
              <TableHead className="text-navy-400 text-[11px] uppercase tracking-wider font-semibold px-4">Nama Task</TableHead>
              <TableHead className="text-navy-400 text-[11px] uppercase tracking-wider font-semibold px-4">RK Anggota</TableHead>
              {viewScope === "team" && (
                <TableHead className="text-navy-400 text-[11px] uppercase tracking-wider font-semibold px-4">Pelaksana</TableHead>
              )}
              <TableHead className="text-navy-400 text-[11px] uppercase tracking-wider font-semibold px-4 w-32">Jenis</TableHead>
              <TableHead className="text-navy-400 text-[11px] uppercase tracking-wider font-semibold px-4 w-28">Target</TableHead>
              <TableHead className="text-navy-400 text-[11px] uppercase tracking-wider font-semibold px-4 w-32">Tenggat</TableHead>
              <TableHead className="w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {/* Inline add row — always visible */}
            <InlineAddRow
              rkAnggotaList={rkAnggotaList}
              viewScope={viewScope}
              onCreate={onCreate}
            />

            {tasks.map((task: any) => {
              const rkAnggota = rkAnggotaList.find(
                (rk: any) => rk.id === task.rkAnggotaId,
              );
              const isSelected = selectedIds.includes(task.id);
              const isDone = task.status === "DONE";

              return (
                <TableRow 
                  key={task.id} 
                  className={cn(
                    "hover:bg-warm-50/50 group border-b border-warm-100/50",
                    isSelected && "bg-navy-50/50 hover:bg-navy-50",
                    isDone && "bg-warm-50/30"
                  )}
                >
                  <TableCell className="w-12 px-4 text-center">
                    <div className="flex items-center justify-center">
                      <Checkbox 
                        checked={isSelected} 
                        onCheckedChange={() => toggleOne(task.id)} 
                        className={cn(
                          "transition-all border-warm-300 data-[state=checked]:bg-navy-800 data-[state=checked]:border-navy-800",
                          !isSelected && "opacity-20 group-hover:opacity-100"
                        )} 
                      />
                    </div>
                  </TableCell>
                  
                  <TableCell className="px-4 py-3">
                    <div className="flex-1 min-w-0">
                        <button 
                          className={cn(
                            "text-left font-semibold text-navy-900 transition-all focus-visible:outline-none hover:text-navy-700",
                            isDone && "line-through text-navy-300 opacity-60 font-medium"
                          )} 
                          onClick={() => onEdit(task)} 
                          title="Klik untuk melihat/edit detail"
                        >
                          {task.name}
                        </button>
                        
                        <div className={cn("flex items-center gap-2 mt-1", isDone && "opacity-50")}>
                          <StatusCell task={task} onStatusChange={onStatusChange} />
                          {task.buktiUrl && ( 
                            <a 
                              href={task.buktiUrl} 
                              target="_blank" 
                              rel="noopener noreferrer" 
                              className="inline-flex items-center gap-1 text-[10px] text-navy-400 hover:text-navy-600 transition-colors" 
                            > 
                              <ExternalLink className="h-2.5 w-2.5" /> 
                              Bukti
                            </a> 
                          )}
                        </div>
                      </div>
                  </TableCell>

                  <TableCell className={cn("px-4 py-3 transition-opacity", isDone && "opacity-40")}>
                    {rkAnggota ? ( 
                      <div className="max-w-[150px]">
                        <p className="text-xs font-semibold text-navy-700 truncate">{rkAnggota.code}</p>
                        <p className="text-[10px] text-navy-400 line-clamp-1">{rkAnggota.name}</p>
                      </div> 
                    ) : ( 
                      <span className="text-[10px] text-navy-300">—</span> 
                    )}
                  </TableCell>

                  {viewScope === "team" && (
                    <TableCell className={cn("px-4 py-3 transition-opacity", isDone && "opacity-40")}>
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-full bg-navy-100 flex items-center justify-center text-[10px] font-bold text-navy-700 uppercase">
                          {task.rkAnggota?.pegawai?.namaLengkap?.substring(0, 2) || "??"}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-navy-900 truncate">
                            {task.rkAnggota?.pegawai?.namaLengkap || "Tidak Diketahui"}
                          </p>
                          <p className="text-[9px] text-navy-400 truncate">
                            {task.rkAnggota?.pegawai?.nip || "-"}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                  )}

                  <TableCell className={cn("px-4 py-3 transition-opacity", isDone && "opacity-40")}>
                    {task.jenisTask ? ( 
                      <Badge 
                        variant="outline" 
                        className="bg-white text-navy-600 border-warm-200 rounded-md text-[10px] font-medium h-5 px-1.5" 
                      > 
                        {JENIS_TASK_LABELS[task.jenisTask] || task.jenisTask} 
                      </Badge> 
                    ) : ( 
                      <span className="text-xs text-navy-300">—</span> 
                    )}
                  </TableCell>

                  <TableCell className={cn("px-4 py-3 transition-opacity", isDone && "opacity-40")}>
                    {task.jumlahTarget ? ( 
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm font-semibold text-navy-900">{Number(task.jumlahTarget)}</span>
                        <span className="text-[9px] text-navy-400 font-medium uppercase tracking-wider">
                          {SATUAN_TARGET_LABELS[task.satuanTarget] || task.satuanTarget || "ITEM"}
                        </span>
                      </div> 
                    ) : ( 
                      <span className="text-xs text-navy-300">—</span> 
                    )}
                  </TableCell>

                  <TableCell className={cn("px-4 py-3 transition-opacity", isDone && "opacity-40")}>
                    <span className="text-xs text-navy-600 whitespace-nowrap">
                      {formatDate(task.dueDate)}
                    </span>
                  </TableCell>

                  <TableCell className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-navy-400 hover:text-navy-700 hover:bg-warm-100 opacity-40 group-hover:opacity-100 transition-opacity" 
                        onClick={() => onEdit(task)}
                        title="Edit Tugas"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-navy-400 hover:text-red-600 hover:bg-red-50 opacity-40 group-hover:opacity-100 transition-opacity" 
                        onClick={() => onDelete(task)}
                        title="Hapus Tugas"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}

          </TableBody>
        </Table>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-4 py-2.5 border-t border-warm-100">
        <span className="text-xs text-navy-400 px-2.5 py-1.5 italic">
          Tekan Enter untuk simpan · Esc untuk reset
        </span>
        <p className="text-xs text-navy-400 pl-2">
          {tasks.length}
          {total != null ? ` / ${total}` : ""} task
        </p>
      </div>
    </div>
  );
}
