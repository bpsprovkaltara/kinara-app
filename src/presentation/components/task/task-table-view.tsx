"use client";


/**
 * Modul: Komponen: task-table-view.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import {
  Activity,
  Check,
  ChevronDown,
  Loader2,
  Pencil,
  Target,
  Trash2,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { EmptyState } from "@/presentation/components/shared/empty-state";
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
import {
  InlineCreateRow,
  type InlineCreatePayload,
} from "@/presentation/components/task/inline-create-row";

type AktivitasStatus =
  | "TODO"
  | "IN_PROGRESS"
  | "REVIEW"
  | "REVISI"
  | "DONE"
  | "BLOCKED";

const STATUS_OPTIONS: { value: AktivitasStatus; label: string; dot: string }[] =
  [
    { value: "TODO", label: "To Do", dot: "bg-slate-400" },
    { value: "IN_PROGRESS", label: "In Progress", dot: "bg-blue-500" },
    { value: "REVIEW", label: "Review", dot: "bg-violet-400" },
    { value: "REVISI", label: "Revisi", dot: "bg-orange-400" },
    { value: "DONE", label: "Selesai", dot: "bg-emerald-500" },
    { value: "BLOCKED", label: "Blocked", dot: "bg-red-400" },
  ];

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export interface TaskTableViewProps {
  tasks: any[];
  isLoading: boolean;
  total?: number;
  kegiatanList?: any[];
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
  onStatusChange: (taskId: string, newStatus: string) => void;
  onInlineCreate?: (payload: InlineCreatePayload) => Promise<boolean>;
}

function StatusCell({
  task,
  onStatusChange,
}: {
  task: any;
  onStatusChange: (taskId: string, newStatus: string) => void;
}) {
  const current = (task.status ?? "TODO") as AktivitasStatus;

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
            <span
              className={cn("w-2 h-2 rounded-full flex-shrink-0", opt.dot)}
            />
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

function getPelaksana(task: any) {
  return task.rkAnggota?.rkAnggota?.anggota?.[0]?.pegawai ?? null;
}

/** Komponen: TaskTableView. */
export function TaskTableView({
  tasks,
  isLoading,
  total,
  kegiatanList = [],
  onEdit,
  onDelete,
  onStatusChange,
  onInlineCreate,
}: TaskTableViewProps) {
  const inlineMode = !!onInlineCreate;

  if (isLoading) {
    return (
      <Card className="border-warm-200 p-12">
        <div className="flex flex-col items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
          <p className="text-sm text-navy-500">Memuat data aktivitas...</p>
        </div>
      </Card>
    );
  }

  if (tasks.length === 0 && !onInlineCreate) {
    return (
      <Card className="border-warm-200">
        <EmptyState
          icon={Activity}
          title="Tidak ada aktivitas ditemukan"
          description="Coba ubah filter atau buat aktivitas baru"
        />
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
                Aktivitas
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Kegiatan / RK
              </TableHead>
              {!inlineMode && (
                <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                  Pelaksana
                </TableHead>
              )}
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Status
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Tanggal
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 text-center">
                Target
              </TableHead>
              <TableHead className="px-6 w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {onInlineCreate && (
              <InlineCreateRow
                kegiatanList={kegiatanList}
                onCreate={onInlineCreate}
              />
            )}
            {tasks.length === 0 && onInlineCreate && (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={6}
                  className="px-6 py-8 text-center text-sm text-navy-400"
                >
                  Belum ada aktivitas. Mulai ketik di baris atas untuk menambah.
                </TableCell>
              </TableRow>
            )}
            {tasks.map((task: any) => {
              const pelaksana = getPelaksana(task);
              const kegiatan = kegiatanList.find(
                (k: any) => k.id === task.kegiatanId,
              );
              const rk = task.rkAnggota?.rkAnggota;

              return (
                <TableRow key={task.id} className="hover:bg-warm-50/50 group">
                  <TableCell className="px-6 py-3.5">
                    <button
                      type="button"
                      className="block text-left group/link"
                      onClick={() => onEdit(task)}
                    >
                      <p className="font-medium text-navy-900 group-hover/link:text-navy-700 transition-colors">
                        {task.name}
                      </p>
                      <p className="text-xs text-navy-400 mt-0.5">
                        {task.code}
                        {task.jenisAktivitas && (
                          <> &middot; {task.jenisAktivitas.replace(/_/g, " ")}</>
                        )}
                      </p>
                    </button>
                  </TableCell>
                  <TableCell className="px-6 py-3.5 text-navy-500">
                    <div>
                      <p className="text-sm text-navy-700">
                        {kegiatan?.name ?? "-"}
                      </p>
                      {rk && (
                        <p className="text-xs text-navy-400 mt-0.5">
                          {rk.code} — {rk.name}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  {!inlineMode && (
                    <TableCell className="px-6 py-3.5">
                      {pelaksana ? (
                        <div className="flex items-center gap-2">
                          <AvatarInitials
                            name={pelaksana.namaLengkap}
                            size="sm"
                          />
                          <span className="text-navy-700">
                            {pelaksana.namaLengkap}
                          </span>
                        </div>
                      ) : (
                        <span className="text-navy-400">-</span>
                      )}
                    </TableCell>
                  )}
                  <TableCell className="px-6 py-3.5">
                    <StatusCell task={task} onStatusChange={onStatusChange} />
                  </TableCell>
                  <TableCell className="px-6 py-3.5">
                    <div className="text-sm text-navy-600">
                      {formatDate(task.startDate)}
                    </div>
                    {task.dueDate && (
                      <div className="text-xs text-navy-400">
                        s.d. {formatDate(task.dueDate)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="px-6 py-3.5 text-center">
                    {task.jumlahTarget ? (
                      <Badge
                        variant="outline"
                        className="bg-navy-50 text-navy-600 border-navy-200 rounded-full text-[11px] inline-flex items-center gap-1"
                      >
                        <Target className="h-2.5 w-2.5" />
                        {Number(task.jumlahTarget)} {task.satuanTarget ?? ""}
                      </Badge>
                    ) : (
                      <span className="text-navy-400">-</span>
                    )}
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

      <div className="flex items-center justify-between px-6 py-3 border-t border-warm-100">
        <p className="text-xs text-navy-400">
          Menampilkan {tasks.length}
          {total != null ? ` dari ${total}` : ""} aktivitas
        </p>
      </div>
    </Card>
  );
}
