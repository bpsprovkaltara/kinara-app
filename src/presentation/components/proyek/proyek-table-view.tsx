"use client";


/**
 * Modul: Komponen: proyek-table-view.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import Link from "next/link";
import {
  Check,
  ChevronDown,
  Eye,
  FolderKanban,
  Pencil,
  Trash2,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FADE_IN } from "@/presentation/components/shared/motion";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Button } from "@/presentation/components/registry-ui/button";
import { Skeleton } from "@/presentation/components/registry-ui/skeleton";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { ClampedText } from "@/presentation/components/shared/clamped-text";
import { ListTable } from "@/presentation/components/shared/list-table";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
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

type ProyekStatus = "DRAFT" | "BERJALAN" | "SELESAI" | "DIBATALKAN";

const STATUS_OPTIONS: { value: ProyekStatus; label: string; dot: string }[] = [
  { value: "DRAFT", label: "Draft", dot: "bg-content-tertiary" },
  { value: "BERJALAN", label: "Berjalan", dot: "bg-info" },
  { value: "SELESAI", label: "Selesai", dot: "bg-success" },
  { value: "DIBATALKAN", label: "Dibatalkan", dot: "bg-destructive" },
];

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

interface ProyekTableViewProps {
  proyekList: any[];
  isLoading: boolean;
  total?: number;
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  onEdit?: (proyek: any) => void;
  onDelete?: (proyek: any) => void;
  onStatusChange?: (proyekId: string, newStatus: string) => void;
}

function StatusCell({
  proyek,
  onStatusChange,
}: {
  proyek: any;
  onStatusChange?: (proyekId: string, newStatus: string) => void;
}) {
  const current = proyek.status as ProyekStatus;
  if (!onStatusChange) return <StatusBadge status={current} />;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="group flex items-center gap-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
          title="Ubah status"
          aria-label={`${STATUS_OPTIONS.find((option) => option.value === current)?.label ?? current}, ubah status proyek ${proyek.name}`}
        >
          <StatusBadge status={current} />
          <ChevronDown className="h-3 w-3 text-content-tertiary opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-[opacity,transform] duration-200 ease-out group-data-[state=open]:rotate-180 group-data-[state=open]:opacity-100 -ml-0.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-40">
        {STATUS_OPTIONS.map((opt) => (
          <DropdownMenuItem
            key={opt.value}
            className="flex items-center gap-2 cursor-pointer"
            onSelect={() => {
              if (opt.value !== current) onStatusChange(proyek.id, opt.value);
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

/** Komponen: ProyekTableView. */
export function ProyekTableView({
  proyekList,
  isLoading,
  total,
  page = 1,
  totalPages = 1,
  onPageChange,
  onEdit,
  onDelete,
  onStatusChange,
}: ProyekTableViewProps) {
  if (isLoading) {
    return (
      <SectionCard>
        <div className="space-y-3" role="status">
          <span className="sr-only">Memuat data proyek…</span>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} aria-hidden="true" aria-label={undefined} className="h-12 w-full" />
          ))}
        </div>
      </SectionCard>
    );
  }

  if (proyekList.length === 0) {
    return (
      <SectionCard noPadding>
        <EmptyState
          icon={FolderKanban}
          title="Tidak ada proyek ditemukan"
          description="Coba ubah filter atau buat proyek baru"
        />
      </SectionCard>
    );
  }

  return (
    <SectionCard noPadding className={FADE_IN}>
      <div className="overflow-x-auto">
        <ListTable>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-4">
                Proyek
              </TableHead>
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-4">
                Tim
              </TableHead>
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-4">
                PIC
              </TableHead>
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-4">
                Status
              </TableHead>
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-4">
                Tanggal
              </TableHead>
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider font-medium px-4 text-center">
                RK Anggota
              </TableHead>
              <TableHead className="px-4 w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {proyekList.map((proyek: any) => (
              <TableRow key={proyek.id} className="hover:bg-muted/30 group">
                <TableCell className="px-4 py-3.5">
                  <div className="min-w-56">
                    <ClampedText textClassName="font-medium">
                      <Link
                        href={`/proyek/${proyek.id}`}
                        className="text-foreground hover:text-primary transition-colors"
                      >
                        {proyek.name}
                      </Link>
                    </ClampedText>
                    <p className="text-xs text-content-secondary mt-0.5">
                      {proyek.code}
                      {proyek.rkKetua && <> &middot; {proyek.rkKetua.code}</>}
                    </p>
                  </div>
                </TableCell>
                <TableCell data-label="Tim" className="px-4 py-3.5 text-muted-foreground">
                  <div className="min-w-24">{proyek.rkKetua?.tim?.name ?? "-"}</div>
                </TableCell>
                <TableCell data-label="PIC" className="px-4 py-3.5">
                  {proyek.pic ? (
                    <div className="flex min-w-32 items-center gap-2">
                      <AvatarInitials
                        name={proyek.pic.namaLengkap}
                        size="sm"
                      />
                      <span className="text-foreground">
                        {proyek.pic.namaLengkap}
                      </span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell data-label="Status" className="px-4 py-3.5">
                  <StatusCell proyek={proyek} onStatusChange={onStatusChange} />
                </TableCell>
                <TableCell data-label="Tanggal" className="px-4 py-3.5">
                  <div className="whitespace-nowrap text-sm text-muted-foreground">
                    {formatDate(proyek.startDate)}
                  </div>
                  {proyek.endDate && (
                    <div className="whitespace-nowrap text-xs text-muted-foreground">
                      s.d. {formatDate(proyek.endDate)}
                    </div>
                  )}
                </TableCell>
                <TableCell data-label="RK Anggota" className="px-4 py-3.5 text-center">
                  <Badge
                    variant="outline"
                    className="bg-muted text-muted-foreground border-border-strong rounded-full text-[11px]"
                  >
                    {proyek._count?.rkAnggota ?? 0}
                  </Badge>
                </TableCell>
                <TableCell className="px-4 py-3.5">
                  <TooltipProvider delayDuration={300}>
                    <div className="flex items-center gap-1">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 opacity-50 hover:opacity-100 focus-visible:opacity-100 hover:bg-muted"
                            asChild
                          >
                            <Link href={`/proyek/${proyek.id}`} aria-label={`Lihat detail ${proyek.name}`}>
                              <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                            </Link>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Lihat Detail</TooltipContent>
                      </Tooltip>
                      {onEdit && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 opacity-50 hover:opacity-100 focus-visible:opacity-100 hover:bg-muted"
                              onClick={() => onEdit(proyek)}
                              aria-label={`Edit ${proyek.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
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
                              className="h-8 w-8 opacity-50 hover:opacity-100 focus-visible:opacity-100 hover:bg-error-bg"
                              onClick={() => onDelete(proyek)}
                              aria-label={`Hapus ${proyek.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Hapus</TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </TooltipProvider>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </ListTable>
      </div>

      <div className="border-t border-border-subtle">
        <ListPagination
          currentCount={proyekList.length}
          itemLabel="proyek"
          page={page}
          total={total ?? proyekList.length}
          totalPages={totalPages}
          onPageChange={onPageChange ?? (() => undefined)}
        />
      </div>
    </SectionCard>
  );
}
