
import { format } from "date-fns";

import { useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Loader2,
  ListTodo,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { Badge } from "@/presentation/components/ui/badge";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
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

type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "BLOCKED";

const STATUS_OPTIONS: { value: TaskStatus; label: string; dot: string }[] = [
  { value: "TODO", label: "Todo", dot: "bg-navy-300" },
  { value: "IN_PROGRESS", label: "In Progress", dot: "bg-amber-400" },
  { value: "BLOCKED", label: "Blocked", dot: "bg-red-400" },
  { value: "DONE", label: "Done", dot: "bg-emerald-500" },
];

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

interface TaskTableViewProps {
  tasks: any[];
  rkAnggotaList: any[];
  isLoading: boolean;
  total?: number;
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
  onStatusChange: (taskId: string, newStatus: string) => void;
  onCreate: (data: Record<string, unknown>) => Promise<void>;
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
          className="group flex items-center gap-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-400 focus-visible:ring-offset-1"
          title="Ubah status"
        >
          <StatusBadge status={current} />
          <ChevronDown className="h-3 w-3 text-navy-300 opacity-0 group-hover:opacity-100 transition-opacity -ml-0.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-40">
        {STATUS_OPTIONS.map((opt) => (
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
const JENIS_TASK_LABELS: Record<string, string> = {
  LAPORAN: "Laporan",
  PRESENTASI: "Presentasi",
  RAPAT_KOORDINASI: "Rapat / Koordinasi",
  DOKUMEN_ADMINISTRASI: "Dokumen / Administrasi",
  PENGAWASAN_LAPANGAN: "Pengawasan Lapangan",
};

function InlineAddRow({
  rkAnggotaList,
  onCreate,
}: {
  rkAnggotaList: any[];
  onCreate: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [rkAnggotaId, setRkAnggotaId] = useState(
    rkAnggotaList.length === 1 ? rkAnggotaList[0].id : "",
  );
  const [jenisTask, setJenisTask] = useState("");
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);

  function resetForm() {
    setName("");
    setRkAnggotaId(rkAnggotaList.length === 1 ? rkAnggotaList[0].id : "");
    setJenisTask("");
    setDueDate(undefined);
    setError("");
    nameRef.current?.focus();
  }

  async function submit() {
    if (!name.trim()) {
      setError("Nama task harus diisi");
      nameRef.current?.focus();
      return;
    }
    if (!rkAnggotaId) {
      setError("RK Anggota harus dipilih");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      await onCreate({
        name: name.trim(),
        rkAnggotaId: rkAnggotaId,
        jenisTask: jenisTask || undefined,
        status: "TODO",
        dueDate: dueDate ? format(dueDate, "yyyy-MM-dd") : undefined,
      });
      resetForm();
    } catch (err: any) {
      setError(err.message || "Gagal membuat task");
    } finally {
      setIsSubmitting(false);
    }
  }

  const inputClass =
    "w-full text-sm text-navy-900 placeholder:text-navy-300 bg-transparent border-0 outline-none focus:ring-0 disabled:opacity-50";

  return (
    <>
      <TableRow className="bg-navy-50/40 border-b-2 border-navy-200">
        {/* Name input */}
        <TableCell className="px-6 py-2.5">
          <input
            ref={nameRef}
            autoFocus
            value={name}
            disabled={isSubmitting}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
              if (e.key === "Escape") resetForm();
            }}
            placeholder="Nama task baru..."
            className={cn(inputClass, "font-medium")}
          />
        </TableCell>

        {/* RK Anggota select */}
        <TableCell className="px-6 py-2.5">
          <select
            value={rkAnggotaId}
            disabled={isSubmitting}
            onChange={(e) => setRkAnggotaId(e.target.value)}
            className="text-xs text-navy-700 bg-white border border-warm-200 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-navy-400 max-w-[180px] disabled:opacity-50"
          >
            <option value="">Pilih RK Anggota</option>
            {rkAnggotaList.map((rk: any) => (
              <option key={rk.id} value={rk.id}>
                {rk.code} — {rk.name}
              </option>
            ))}
          </select>
        </TableCell>

        {/* Jenis Task select */}
        <TableCell className="px-6 py-2.5">
          <select
            value={jenisTask}
            disabled={isSubmitting}
            onChange={(e) => setJenisTask(e.target.value)}
            className="text-xs text-navy-700 bg-white border border-warm-200 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-navy-400 max-w-[180px] disabled:opacity-50"
          >
            <option value="">Pilih Jenis</option>
            {Object.entries(JENIS_TASK_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </TableCell>

        {/* Due date input */}
        <TableCell className="px-6 py-2.5">
          <DatePicker
            date={dueDate}
            onSelect={setDueDate}
            formatStr="d MMM yyyy"
            className="w-[130px] text-xs h-7 border-none shadow-none px-2 bg-transparent hover:bg-white/50 focus:bg-white transition-colors"
            placeholder="Tenggat..."
            disabled={isSubmitting}
          />
        </TableCell>

        {/* Actions */}
        <TableCell className="px-4 py-2.5">
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              className="h-7 w-7 bg-navy-800 hover:bg-navy-700"
              disabled={isSubmitting}
              onClick={submit}
              title="Simpan (Enter)"
            >
              {isSubmitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              disabled={isSubmitting}
              onClick={resetForm}
              title="Reset (Esc)"
            >
              <X className="h-3.5 w-3.5 text-navy-400" />
            </Button>
          </div>
        </TableCell>
      </TableRow>

      {/* Error row */}
      {error && (
        <TableRow className="bg-red-50 hover:bg-red-50">
          <TableCell colSpan={5} className="px-6 py-2 text-xs text-red-600">
            {error}
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

export function TaskTableView({
  tasks,
  rkAnggotaList,
  isLoading,
  total,
  onEdit,
  onDelete,
  onStatusChange,
  onCreate,
}: TaskTableViewProps) {

  if (isLoading) {
    return (
      <Card className="border-warm-200 p-12">
        <div className="flex flex-col items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
          <p className="text-sm text-navy-500">Memuat data task...</p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="border-warm-200 overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-warm-50 hover:bg-warm-50">
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Nama Task
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                RK Anggota
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-40">
                Jenis Task
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-32">
                Tenggat
              </TableHead>
              <TableHead className="px-4 w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {/* Inline add row — always visible */}
            <InlineAddRow
              rkAnggotaList={rkAnggotaList}
              onCreate={onCreate}
            />

            {tasks.map((task: any) => {
              const rkAnggota = rkAnggotaList.find(
                (rk: any) => rk.id === task.rkAnggotaId,
              );
              return (
                <TableRow key={task.id} className="hover:bg-warm-50/50 group">
                  <TableCell className="px-6 py-3.5">
                    <div>
                      <button
                        className="text-left font-medium text-navy-900 hover:underline decoration-navy-300 underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-400 rounded"
                        onClick={() => onEdit(task)}
                      >
                        {task.name}
                      </button>
                      <div className="flex items-center gap-2 mt-0.5">
                        
                        <StatusCell task={task} onStatusChange={onStatusChange} />
                      </div>
                      {task.description && (
                        <p className="text-xs text-navy-400 mt-0.5 line-clamp-1">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="px-6 py-3.5">
                    {rkAnggota ? (
                      <div>
                        <p className="text-sm font-medium text-navy-700">
                          {rkAnggota.code}
                        </p>
                        <p className="text-xs text-navy-400 line-clamp-1">
                          {rkAnggota.name}
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs text-navy-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="px-6 py-3.5">
                    {task.jenisTask ? (
                      <Badge
                        variant="outline"
                        className="bg-violet-50 text-violet-700 border-violet-200 rounded-full text-xs font-medium whitespace-nowrap"
                      >
                        {JENIS_TASK_LABELS[task.jenisTask] || task.jenisTask}
                      </Badge>
                    ) : (
                      <span className="text-xs text-navy-400">—</span>
                    )}
                  </TableCell>

                  <TableCell className="px-6 py-3.5">
                    <span className="text-sm text-navy-600">
                      {formatDate(task.dueDate)}
                    </span>
                  </TableCell>
                  <TableCell className="px-6 py-3.5">
                    <TooltipProvider delayDuration={300}>
                      <div className="flex items-center gap-1">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                              onClick={() => onEdit(task)}
                            >
                              <Pencil className="h-3.5 w-3.5 text-navy-400" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Edit</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-red-50"
                              onClick={() => onDelete(task)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-400" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Hapus</TooltipContent>
                        </Tooltip>
                      </div>
                    </TooltipProvider>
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
    </Card>
  );
}
