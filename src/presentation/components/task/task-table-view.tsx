"use client";

/**
 * Modul: Komponen: task-table-view.tsx
 * Tanggung jawab: Tampilan tabel untuk daftar aktivitas.
 * Fitur tambahan: spine warna tim, chip tim, badge "Saya", dan pengelompokan per tim.
 */

import { useMemo, useState } from "react";
import {
  Activity,
  Check,
  ChevronDown,
  Loader2,
  Paperclip,
  Pencil,
  Target,
  Trash2,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FADE_IN } from "@/presentation/components/shared/motion";
import { getStatusTautanBadge } from "@/presentation/components/task/task-status-tautan";
import { ClampedText } from "@/presentation/components/shared/clamped-text";
import { DataTableCard } from "@/presentation/components/patterns/data-table-card";
import { ListTable } from "@/presentation/components/shared/list-table";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/presentation/components/registry-ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/registry-ui/tooltip";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import {
  InlineCreateRow,
  type InlineCreatePayload,
} from "@/presentation/components/task/inline-create-row";
import { TimTag } from "@/presentation/components/shared/tim-tag";
import { TimGroupHeader } from "@/presentation/components/task/tim-group-header";
import { getTeamColor } from "@/shared/utils/team-color";
import { JENIS_TASK_LABELS } from "@/shared/constants/task.constants";
import { shouldShowMineBadge } from "@/presentation/components/task/task-ownership";
import { labelTriwulan } from "@/core/services/kipapp-kirim";
import { TaskKipappDeliveryCell } from "@/presentation/components/task/task-kipapp-delivery-cell";

type AktivitasStatus =
  | "TODO"
  | "IN_PROGRESS"
  | "REVIEW"
  | "REVISI"
  | "DONE"
  | "BLOCKED";

const MUTABLE_STATUS_OPTIONS: { value: AktivitasStatus; label: string; dot: string }[] =
  [
    { value: "TODO", label: "To Do", dot: "bg-muted-foreground" },
    { value: "IN_PROGRESS", label: "In Progress", dot: "bg-info" },
    { value: "REVISI", label: "Revisi", dot: "bg-warning" },
    { value: "BLOCKED", label: "Blocked", dot: "bg-destructive" },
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
  onEdit?: (task: any) => void;
  onDelete?: (task: any) => void;
  onPelaksanaan?: (task: any) => void;
  onStatusChange?: (taskId: string, newStatus: string) => void;
  onInlineCreate?: (payload: InlineCreatePayload) => Promise<boolean>;
  /** Aktifkan pengelompokan baris per tim */
  groupByTim?: boolean;
  /** Id pegawai yang sedang login — dipakai untuk menentukan badge "Saya" */
  currentPegawaiId?: string | null;
  /** Tampilkan badge "Saya" hanya pada konteks ketua tim */
  showMineBadge?: boolean;
  /** RK yang boleh dipilih. Disaring per baris menurut pemilik catatan. */
  linkRkOptions?: { id: string; label: string; pegawaiIds: string[] }[];
  onLinkRk?: (taskId: string, rkAnggotaId: string) => Promise<void>;
  linkingTaskId?: string | null;
  /** Ketua boleh menempel catatan anggota, bukan hanya catatannya sendiri. */
  allowMemberLink?: boolean;
  /** Handler kirim satu pelaksanaan ke KIPAPP (Spec #143). */
  onKirimKipapp?: (taskId: string) => void;
  /** Tandai satu aktivitas siap kirim. */
  onSiapKirimKipapp?: (taskId: string) => void;
  /** Buka isian kirim satu aktivitas. */
  onIsianKipapp?: (taskId: string) => void;
  /** Kiriman atau penyimpanan isian sedang berjalan. */
  isKipappBusy?: boolean;
}

interface RkSkpTertaut {
  tahun: number;
  triwulan: number;
  rkSkp: { id: string; nama: string; rkAnggotaId: string | null };
}

function TautkanRkControl({
  options,
  pending,
  onLink,
}: {
  options: { id: string; label: string }[];
  pending: boolean;
  onLink: (rkAnggotaId: string) => void;
}) {
  const [rkId, setRkId] = useState(options[0]?.id ?? "");
  const selected = options.some((option) => option.id === rkId) ? rkId : (options[0]?.id ?? "");
  if (options.length === 0) {
    return <p className="text-xs text-muted-foreground">Belum ada RK yang mencantumkan Anda</p>;
  }
  return (
    <div className="flex items-center gap-2">
      <select
        aria-label="RK tujuan"
        className="h-8 max-w-[220px] rounded-md border border-border bg-card px-2 text-xs text-content-secondary"
        value={selected}
        onChange={(event) => setRkId(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-8"
        disabled={!selected || pending}
        onClick={() => onLink(selected)}
      >
        {pending ? "Menempel..." : "Tempel"}
      </Button>
    </div>
  );
}

function StatusCell({
  task,
  onStatusChange,
}: {
  task: any;
  onStatusChange?: (taskId: string, newStatus: string) => void;
}) {
  const current = (task.status ?? "TODO") as AktivitasStatus;
  if (!onStatusChange) return <StatusBadge status={current} />;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="group flex items-center gap-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
          title="Ubah status"
        >
          <StatusBadge status={current} />
          <ChevronDown className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-[opacity,transform] duration-200 ease-out group-data-[state=open]:rotate-180 group-data-[state=open]:opacity-100 -ml-0.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-40">
        {MUTABLE_STATUS_OPTIONS.map((opt) => (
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
              <Check className="h-3.5 w-3.5 ml-auto text-muted-foreground" />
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

/**
 * Merender satu baris aktivitas dengan spine warna tim, chip tim, dan badge "Saya".
 * Dipisah sebagai fungsi agar bisa dipakai oleh mode flat maupun group-by-tim.
 */
function renderTaskRow(
  task: any,
  kegiatanList: any[],
  inlineMode: boolean,
  onEdit: ((task: any) => void) | undefined,
  onDelete: ((task: any) => void) | undefined,
  onPelaksanaan: ((task: any) => void) | undefined,
  onStatusChange: ((taskId: string, newStatus: string) => void) | undefined,
  currentPegawaiId?: string | null,
  showMineBadge = false,
  linkRkOptions?: { id: string; label: string; pegawaiIds: string[] }[],
  onLinkRk?: (taskId: string, rkAnggotaId: string) => Promise<void>,
  linkingTaskId?: string | null,
  allowMemberLink = false,
  kipapp: Pick<TaskTableViewProps, "onKirimKipapp" | "onSiapKirimKipapp" | "onIsianKipapp" | "isKipappBusy"> = {},
) {
  const pelaksana = getPelaksana(task);
  const kegiatan = kegiatanList.find((k: any) => k.id === task.kegiatanId);
  const rk = task.rkAnggota?.rkAnggota;
  const tim = task.tim as { id: string; name: string } | null | undefined;

  // Cek apakah aktivitas ini milik pengguna yang sedang login
  const isMine =
    !!currentPegawaiId &&
    task.rkAnggota?.rkAnggota?.anggota?.some(
      (a: any) => a.pegawai.id === currentPegawaiId,
    );
  const shouldRenderMineBadge = shouldShowMineBadge({
    isKetuaTim: showMineBadge,
    isMine,
  });

  const tautanBadge = getStatusTautanBadge(task.statusTautan);
  const rkSkp: RkSkpTertaut[] = task.tautanRkSkp ?? [];
  // Catatan pada RK Utama boleh pindah ke RK tim begitu semua pasangannya dikonfirmasi sama.
  const rkTimPasangan =
    rkSkp.length > 0 && rkSkp.every((item) => item.rkSkp.rkAnggotaId === rkSkp[0].rkSkp.rkAnggotaId)
      ? rkSkp[0].rkSkp.rkAnggotaId
      : null;

  // Warna spine kiri — netral bila tidak ada tim
  const spineClass = tim
    ? getTeamColor(tim.id).spine
    : "border-border";

  // Warna ring avatar untuk tugas sendiri
  const avatarRingClass =
    isMine && tim ? cn("ring-2 ring-offset-1", getTeamColor(tim.id).ring) : undefined;

  return (
    <TableRow
      key={task.id}
      className={cn("hover:bg-muted/20 group border-l-4", spineClass)}
    >
      <TableCell className="px-3 py-3.5">
        <div className="min-w-36">
          <ClampedText
            textClassName="font-medium text-foreground"
            onClick={onEdit && (() => onEdit(task))}
          >
            {task.name}
          </ClampedText>
          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
            <p className="text-xs text-content-secondary">{task.code}</p>
            {/* Badge "Saya" hanya muncul saat ketua melihat campuran tugas. */}
            {shouldRenderMineBadge && (
              <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold bg-primary/10 text-content-secondary border border-border">
                Saya
              </span>
            )}
            {/* Keadaan tautan RK (M2): catatan tanpa RK atau RK sudah diarsipkan. */}
            {tautanBadge && (
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold border",
                  tautanBadge.className,
                )}
              >
                {tautanBadge.label}
              </span>
            )}
            {/* Chip tim — ditampilkan di bawah nama bila tim ada */}
            {tim && (
              <TimTag name={tim.name} colorKey={tim.id} size="sm" />
            )}
          </div>
        </div>
      </TableCell>
      <TableCell data-label="Kegiatan / RK" className="px-3 py-3.5 text-muted-foreground">
        {onLinkRk &&
        (task.statusTautan === "BELUM_TERTAUT" || task.statusTautan === "PERLU_TAUTAN_ULANG") &&
        task.pegawaiId &&
        (task.pegawaiId === currentPegawaiId || allowMemberLink) ? (
          <TautkanRkControl
            options={(linkRkOptions ?? []).filter((option) => option.pegawaiIds.includes(task.pegawaiId))}
            pending={linkingTaskId === task.id}
            onLink={(rkAnggotaId) => void onLinkRk(task.id, rkAnggotaId)}
          />
        ) : rkSkp.length > 0 ? (
          <div className="min-w-24 space-y-1.5">
            {rkSkp.map((item) => (
              <ClampedText key={`${item.tahun}-${item.triwulan}`} textClassName="text-sm text-content-secondary">
                {`${labelTriwulan(item)}: ${item.rkSkp.nama}`}
              </ClampedText>
            ))}
            {onLinkRk && rkTimPasangan && task.pegawaiId === currentPegawaiId && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8"
                disabled={linkingTaskId === task.id}
                onClick={() => void onLinkRk(task.id, rkTimPasangan)}
              >
                Pindahkan ke RK tim
              </Button>
            )}
          </div>
        ) : (
          <ClampedText className="min-w-24" textClassName="text-sm text-content-secondary">
            {kegiatan?.name ?? "-"}
            {rk && (
              <span className="mt-0.5 block text-xs">
                {rk.code} — {rk.name}
              </span>
            )}
          </ClampedText>
        )}
      </TableCell>
      {!inlineMode && (
        <TableCell data-label="Pelaksana" className="px-3 py-3.5">
          {pelaksana ? (
            <div className="flex min-w-28 items-center gap-2">
              <AvatarInitials
                name={pelaksana.namaLengkap}
                size="sm"
                className={avatarRingClass}
              />
              <span className="text-content-secondary">{pelaksana.namaLengkap}</span>
            </div>
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </TableCell>
      )}
      <TableCell data-label="Status" className="px-3 py-3.5">
        <StatusCell task={task} onStatusChange={onStatusChange} />
      </TableCell>
      <TableCell data-label="Tanggal" className="px-3 py-3.5">
        <div className="whitespace-nowrap text-sm text-content-secondary">{formatDate(task.startDate)}</div>
        {task.dueDate && (
          <div className="whitespace-nowrap text-xs text-content-secondary">s.d. {formatDate(task.dueDate)}</div>
        )}
      </TableCell>
      <TableCell data-label="Output / Target" className="px-3 py-3.5">
        {task.output || task.jumlahTarget ? (
          <div className="flex flex-col items-start gap-1">
            {task.output && (
              <Badge
                variant="outline"
                className="bg-muted/40 text-content-secondary border-border rounded-xl text-[11px] whitespace-normal"
              >
                {JENIS_TASK_LABELS[task.output] ?? task.output.replace(/_/g, " ")}
              </Badge>
            )}
            {task.jumlahTarget ? (
              <span className="inline-flex items-center gap-1 text-xs text-content-secondary">
                <Target className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="sr-only">Target</span>
                {Number(task.jumlahTarget)} {task.satuanTarget ?? ""}
              </span>
            ) : null}
          </div>
        ) : (
          <span className="text-muted-foreground">-</span>
        )}
      </TableCell>
      <TableCell data-label="KIPAPP" className="px-3 py-3.5">
        <TaskKipappDeliveryCell
          taskId={task.id}
          taskName={task.name}
          delivery={task.kipappDelivery}
          onKirim={kipapp.onKirimKipapp}
          onSiapKirim={kipapp.onSiapKirimKipapp}
          onIsian={kipapp.onIsianKipapp}
          disabled={kipapp.isKipappBusy}
        />
      </TableCell>
      {/* Menempel di kanan: di layar laptop kolom ini jatuh di luar area gulir tabel.
          Garisnya shadow, karena border sel sticky menyisakan celah 1px pada border-collapse. */}
      <TableCell className="sticky right-0 bg-card shadow-[inset_1px_0_0_var(--color-border)] px-2 py-3.5">
        <TooltipProvider delayDuration={300}>
          <div className="flex items-center">
            {onPelaksanaan && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 hover:bg-primary/5"
                    aria-label="Pelaksanaan dan bukti dukung"
                    onClick={() => onPelaksanaan(task)}
                  >
                    <Paperclip className="h-4 w-4 text-content-secondary" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Pelaksanaan / bukti dukung</TooltipContent>
              </Tooltip>
            )}
            {onEdit && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 hover:bg-primary/5"
                    aria-label="Edit aktivitas"
                    onClick={() => onEdit(task)}
                  >
                    <Pencil className="h-4 w-4 text-content-secondary" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Edit</TooltipContent>
              </Tooltip>
            )}
            {onDelete && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 hover:bg-destructive/10"
                    aria-label="Hapus aktivitas"
                    onClick={() => onDelete(task)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Hapus</TooltipContent>
              </Tooltip>
            )}
          </div>
        </TooltipProvider>
      </TableCell>
    </TableRow>
  );
}

/** Komponen: TaskTableView. */
export function TaskTableView({
  tasks,
  isLoading,
  total,
  kegiatanList = [],
  onEdit,
  onDelete,
  onPelaksanaan,
  onStatusChange,
  onInlineCreate,
  groupByTim = false,
  currentPegawaiId,
  showMineBadge = false,
  linkRkOptions,
  onLinkRk,
  linkingTaskId,
  allowMemberLink = false,
  onKirimKipapp,
  onSiapKirimKipapp,
  onIsianKipapp,
  isKipappBusy,
}: TaskTableViewProps) {
  const inlineMode = !!onInlineCreate;

  // State terbuka/tertutup per grup tim — default semua terbuka
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  function toggleGroup(timId: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(timId)) next.delete(timId);
      else next.add(timId);
      return next;
    });
  }

  const kipapp = { onKirimKipapp, onSiapKirimKipapp, onIsianKipapp, isKipappBusy };

  // Kelompokkan tasks berdasarkan tim bila mode aktif
  const groupedTasks = useMemo(() => {
    if (!groupByTim) return null;
    const map = new Map<string, { timId: string; timName: string; tasks: any[] }>();
    for (const task of tasks) {
      const tim = task.tim;
      const key = tim?.id ?? "__tanpa_tim__";
      const name = tim?.name ?? "Tanpa Tim";
      if (!map.has(key)) map.set(key, { timId: key, timName: name, tasks: [] });
      map.get(key)!.tasks.push(task);
    }
    return Array.from(map.values());
  }, [tasks, groupByTim]);

  if (isLoading) {
    return (
      <Card className="border-border p-12">
        <div className="flex flex-col items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">Memuat data aktivitas...</p>
        </div>
      </Card>
    );
  }

  if (tasks.length === 0 && !onInlineCreate) {
    return (
      <Card className="border-border">
        <EmptyState
          icon={Activity}
          title="Tidak ada aktivitas ditemukan"
          description="Coba ubah filter atau buat aktivitas baru"
        />
      </Card>
    );
  }

  return (
    <DataTableCard
      className={FADE_IN}
      footer={
        <p className="text-xs text-muted-foreground">
          Menampilkan {tasks.length}
          {total != null ? ` dari ${total}` : ""} aktivitas
        </p>
      }
    >
      <ListTable>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-3">
              Aktivitas
            </TableHead>
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-3">
              Kegiatan / RK
            </TableHead>
            {!inlineMode && (
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-3">
                Pelaksana
              </TableHead>
            )}
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-3">
              Status
            </TableHead>
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-3">
              Tanggal
            </TableHead>
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-3">
              Output / Target
            </TableHead>
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-3">
              KIPAPP
            </TableHead>
            <TableHead className="sticky right-0 w-12 bg-card shadow-[inset_1px_0_0_var(--color-border)] text-muted-foreground text-xs uppercase tracking-wider font-medium px-2">
              Aksi
            </TableHead>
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
                colSpan={7}
                className="px-3 py-8 text-center text-sm text-muted-foreground"
              >
                Belum ada aktivitas. Mulai ketik di baris atas untuk menambah.
              </TableCell>
            </TableRow>
          )}

          {/* Render mode: flat atau group by tim */}
          {groupedTasks
            ? groupedTasks.map((group) => {
                const isOpen = !collapsedGroups.has(group.timId);
                // Kolom: Aktivitas, Kegiatan/RK, Pelaksana (kondisional), Status, Tanggal, Output/Target, KIPAPP, Aksi
                const colCount = inlineMode ? 7 : 8;
                return (
                  <TimGroupHeader
                    key={group.timId}
                    timName={group.timName}
                    colorKey={group.timId}
                    count={group.tasks.length}
                    open={isOpen}
                    onOpenChange={() => toggleGroup(group.timId)}
                    colSpan={colCount}
                  >
                    {group.tasks.map((task: any) =>
                      renderTaskRow(
                        task,
                        kegiatanList,
                        inlineMode,
                        onEdit,
                        onDelete,
                        onPelaksanaan,
                        onStatusChange,
                        currentPegawaiId,
                        showMineBadge,
                        linkRkOptions,
                        onLinkRk,
                        linkingTaskId,
                        allowMemberLink,
                        kipapp,
                      ),
                    )}
                  </TimGroupHeader>
                );
              })
            : tasks.map((task: any) =>
                renderTaskRow(
                  task,
                  kegiatanList,
                  inlineMode,
                  onEdit,
                  onDelete,
                  onPelaksanaan,
                  onStatusChange,
                  currentPegawaiId,
                  showMineBadge,
                  linkRkOptions,
                  onLinkRk,
                  linkingTaskId,
                  allowMemberLink,
                  kipapp,
                ),
              )}
        </TableBody>
      </ListTable>
    </DataTableCard>
  );
}
