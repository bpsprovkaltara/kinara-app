"use client";

import { cn } from "@/shared/utils/cn";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import { ChevronDown, Loader2, Pencil, Target, Trash2, Plus, Save, X } from "lucide-react";
import { TaskEmptyState } from "./task-empty-state";
import { useState, useEffect } from "react";
import { Input } from "@/presentation/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";

type AktivitasStatus =
  | "TODO"
  | "IN_PROGRESS"
  | "REVIEW"
  | "REVISI"
  | "DONE"
  | "BLOCKED";

const STATUS_OPTIONS: { value: AktivitasStatus; label: string; dot: string }[] =
  [
    { value: "TODO", label: "To Do", dot: "bg-navy-300" },
    { value: "IN_PROGRESS", label: "In Progress", dot: "bg-amber-400" },
    { value: "REVIEW", label: "Review", dot: "bg-violet-400" },
    { value: "REVISI", label: "Revisi", dot: "bg-orange-400" },
    { value: "DONE", label: "Selesai", dot: "bg-emerald-500" },
    { value: "BLOCKED", label: "Blocked", dot: "bg-red-400" },
  ];

const JENIS_LABELS: Record<string, string> = {
  LAPORAN: "Laporan",
  PRESENTASI: "Presentasi",
  RAPAT_KOORDINASI: "Rapat / Koordinasi",
  DOKUMEN_ADMINISTRASI: "Dokumen / Administrasi",
  PENGAWASAN_LAPANGAN: "Pengawasan Lapangan",
};

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function StatusCell({
  task,
  onStatusChange,
}: {
  task: any;
  onStatusChange: (id: string, status: string) => void;
}) {
  const current = STATUS_OPTIONS.find((s) => s.value === task.status);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-1.5 group">
          <div
            className={cn(
              "w-2 h-2 rounded-full flex-shrink-0",
              current?.dot ?? "bg-gray-300",
            )}
          />
          <span className="text-sm text-navy-700">{current?.label ?? task.status}</span>
          <ChevronDown className="h-3.5 w-3.5 text-navy-400 opacity-0 group-hover:opacity-100 transition-opacity" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-40">
        {STATUS_OPTIONS.map((opt) => (
          <DropdownMenuItem
            key={opt.value}
            className={cn(
              "gap-2 cursor-pointer",
              task.status === opt.value && "font-medium bg-warm-50",
            )}
            onClick={() => onStatusChange(task.id, opt.value)}
          >
            <div className={cn("w-2 h-2 rounded-full", opt.dot)} />
            {opt.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface InlineCreateProps {
  rkAnggotaOptions: { value: string; label: string }[];
  onSubmit: (data: {
    name: string;
    rkAnggotaId: string;
    status: string;
    jenisAktivitas?: string;
    jumlahTarget?: number;
    satuanTarget?: string;
  }) => Promise<void>;
  isSubmitting: boolean;
}

export interface TaskTableViewProps {
  tasks: any[];
  isLoading: boolean;
  onEdit: (task: any) => void;
  onDelete: (task: any) => void;
  onStatusChange: (taskId: string, newStatus: string) => void;
  onCreateClick?: () => void;
  inlineCreateProps?: InlineCreateProps;
}

function InlineAddRow({ rkAnggotaOptions, onSubmit, isSubmitting }: InlineCreateProps) {
  const [name, setName] = useState("");
  const [rkAnggotaId, setRkAnggotaId] = useState<string>(
    rkAnggotaOptions.length === 1 ? rkAnggotaOptions[0].value : ""
  );

  // Auto-select if options change to a single item
  useEffect(() => {
    if (rkAnggotaOptions.length === 1 && !rkAnggotaId) {
      setRkAnggotaId(rkAnggotaOptions[0].value);
    }
  }, [rkAnggotaOptions, rkAnggotaId]);
  const [status, setStatus] = useState<string>("TODO");
  const [jenisAktivitas, setJenisAktivitas] = useState<string>("DOKUMEN_ADMINISTRASI");
  const [jumlahTarget, setJumlahTarget] = useState<string>("1");
  const [satuanTarget, setSatuanTarget] = useState<string>("Dokumen");

  const handleSubmit = async () => {
    if (!name.trim() || !rkAnggotaId) return;
    await onSubmit({
      name: name.trim(),
      rkAnggotaId,
      status,
      jenisAktivitas,
      jumlahTarget: parseFloat(jumlahTarget) || 0,
      satuanTarget,
    });
    setName("");
  };

  return (
    <TableRow className="bg-blue-50/30 hover:bg-blue-50/50">
      <TableCell className="px-6 py-4">
        <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-md bg-blue-100 text-blue-700 text-xs font-bold whitespace-nowrap">
          BARU
        </span>
      </TableCell>
      <TableCell className="px-6 py-2">
        <Input
          placeholder="Ketik nama aktivitas..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-8 text-sm"
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSubmit();
          }}
          disabled={isSubmitting}
        />
        <div className="mt-2">
          <Select value={rkAnggotaId} onValueChange={setRkAnggotaId} disabled={isSubmitting}>
            <SelectTrigger className="h-7 text-xs w-full bg-white">
              <SelectValue placeholder="Pilih RK Anggota" />
            </SelectTrigger>
            <SelectContent>
              {rkAnggotaOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-xs">
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </TableCell>
      <TableCell className="px-6 py-2">
        <div className="flex flex-col gap-1.5">
          <Select value={status} onValueChange={setStatus} disabled={isSubmitting}>
            <SelectTrigger className="h-7 text-xs w-full bg-white border-warm-200">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-xs">
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={jenisAktivitas} onValueChange={setJenisAktivitas} disabled={isSubmitting}>
            <SelectTrigger className="h-7 text-xs w-full bg-white border-warm-200">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(JENIS_LABELS).map(([val, lab]) => (
                <SelectItem key={val} value={val} className="text-xs">
                  {lab}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </TableCell>
      <TableCell className="px-6 py-2">
        <div className="flex flex-col gap-1.5">
          <Input
            type="number"
            value={jumlahTarget}
            onChange={(e) => setJumlahTarget(e.target.value)}
            className="h-7 text-xs bg-white"
            placeholder="Target"
          />
          <Input
            value={satuanTarget}
            onChange={(e) => setSatuanTarget(e.target.value)}
            className="h-7 text-xs bg-white"
            placeholder="Satuan"
          />
        </div>
      </TableCell>
      <TableCell className="px-6 py-2">
        <span className="text-xs text-navy-400">—</span>
      </TableCell>
      <TableCell className="px-6 py-2">
        <Button
          size="sm"
          onClick={handleSubmit}
          disabled={!name.trim() || !rkAnggotaId || isSubmitting}
          className="h-8 w-full"
        >
          {isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1" />}
          Simpan
        </Button>
      </TableCell>
    </TableRow>
  );
}

export function TaskTableView({
  tasks,
  isLoading,
  onEdit,
  onDelete,
  onStatusChange,
  onCreateClick,
  inlineCreateProps,
}: TaskTableViewProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-navy-400" />
        <span className="ml-2 text-sm text-navy-500">Memuat data...</span>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <TaskEmptyState
        title="Belum ada aktivitas"
        description="Mulai dengan menambahkan aktivitas baru."
        onCreateClick={onCreateClick}
      />
    );
  }

  return (
    <Card className="border-warm-200 overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-warm-50 hover:bg-warm-50">
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-24">
                Kode
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Nama Aktivitas
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-36">
                Status
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-44">
                Pelaksana
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-28">
                Tenggat
              </TableHead>
              <TableHead className="px-6 w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.map((task: any) => (
              <TableRow key={task.id} className="hover:bg-warm-50/50">
                <TableCell className="px-6 py-4">
                  <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-md bg-navy-800 text-white text-xs font-bold whitespace-nowrap">
                    {task.code ?? "—"}
                  </span>
                </TableCell>
                <TableCell className="px-6 py-4">
                  <div>
                    <p
                      className="font-medium text-navy-900 cursor-pointer hover:underline"
                      onClick={() => onEdit(task)}
                    >
                      {task.name}
                    </p>
                    {task.description && (
                      <p className="text-xs text-navy-400 mt-0.5 line-clamp-1">
                        {task.description}
                      </p>
                    )}
                    {task.jumlahTarget && (
                      <Badge
                        variant="outline"
                        className="mt-1 bg-navy-50 text-navy-700 border-navy-200 rounded-full text-[10px] font-medium inline-flex items-center gap-1"
                      >
                        <Target className="h-2.5 w-2.5" />
                        {Number(task.jumlahTarget)} {task.satuanTarget ?? ""}
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="px-6 py-4">
                  <StatusCell task={task} onStatusChange={onStatusChange} />
                </TableCell>
                <TableCell className="px-6 py-4">
                  <div className="flex flex-col gap-1">
                    {task.rkAnggota?.rkAnggota?.anggota?.map((ang: any) => (
                      <div key={ang.pegawai.id} className="flex flex-col">
                        <span className="text-xs font-medium text-navy-800">
                          {ang.pegawai.namaLengkap}
                        </span>
                        <span className="text-[10px] text-navy-400">
                          {ang.pegawai.nip}
                        </span>
                      </div>
                    )) || <span className="text-xs text-navy-400">—</span>}
                  </div>
                </TableCell>
                <TableCell className="px-6 py-4">
                  <span
                    className={cn(
                      "text-sm",
                      task.status === "IN_PROGRESS"
                        ? "text-amber-600 font-medium"
                        : "text-navy-600",
                    )}
                  >
                    {formatDate(task.dueDate)}
                  </span>
                </TableCell>
                <TableCell className="px-6 py-4">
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
            ))}
            {inlineCreateProps && <InlineAddRow {...inlineCreateProps} />}
          </TableBody>
        </Table>
      </div>
      <div className="px-6 py-3 border-t border-warm-100">
        <p className="text-xs text-navy-400">{tasks.length} aktivitas</p>
      </div>
    </Card>
  );
}
