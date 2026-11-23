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
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";

type ProyekStatus = "DRAFT" | "BERJALAN" | "SELESAI" | "DIBATALKAN";

const STATUS_OPTIONS: { value: ProyekStatus; label: string; dot: string }[] = [
  { value: "DRAFT", label: "Draft", dot: "bg-slate-400" },
  { value: "BERJALAN", label: "Berjalan", dot: "bg-blue-500" },
  { value: "SELESAI", label: "Selesai", dot: "bg-emerald-500" },
  { value: "DIBATALKAN", label: "Dibatalkan", dot: "bg-red-400" },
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
  onEdit: (proyek: any) => void;
  onDelete: (proyek: any) => void;
  onStatusChange: (proyekId: string, newStatus: string) => void;
}

function StatusCell({
  proyek,
  onStatusChange,
}: {
  proyek: any;
  onStatusChange: (proyekId: string, newStatus: string) => void;
}) {
  const current = proyek.status as ProyekStatus;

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
              if (opt.value !== current) onStatusChange(proyek.id, opt.value);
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
      <Card className="border-warm-200 p-12">
        <div className="flex flex-col items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
          <p className="text-sm text-navy-500">Memuat data proyek...</p>
        </div>
      </Card>
    );
  }

  if (proyekList.length === 0) {
    return (
      <Card className="border-warm-200">
        <EmptyState
          icon={FolderKanban}
          title="Tidak ada proyek ditemukan"
          description="Coba ubah filter atau buat proyek baru"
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
                Proyek
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Tim
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                PIC
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Status
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                Tanggal
              </TableHead>
              <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 text-center">
                RK Anggota
              </TableHead>
              <TableHead className="px-6 w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {proyekList.map((proyek: any) => (
              <TableRow key={proyek.id} className="hover:bg-warm-50/50 group">
                <TableCell className="px-6 py-3.5">
                  <Link
                    href={`/proyek/${proyek.id}`}
                    className="block group/link"
                  >
                    <p className="font-medium text-navy-900 group-hover/link:text-navy-700 transition-colors">
                      {proyek.name}
                    </p>
                    <p className="text-xs text-navy-400 mt-0.5">
                      {proyek.code}
                      {proyek.rkKetua && <> &middot; {proyek.rkKetua.code}</>}
                    </p>
                  </Link>
                </TableCell>
                <TableCell className="px-6 py-3.5 text-navy-500">
                  {proyek.rkKetua?.tim?.name ?? "-"}
                </TableCell>
                <TableCell className="px-6 py-3.5">
                  {proyek.pic ? (
                    <div className="flex items-center gap-2">
                      <AvatarInitials
                        name={proyek.pic.namaLengkap}
                        size="sm"
                      />
                      <span className="text-navy-700">
                        {proyek.pic.namaLengkap}
                      </span>
                    </div>
                  ) : (
                    <span className="text-navy-400">-</span>
                  )}
                </TableCell>
                <TableCell className="px-6 py-3.5">
                  <StatusCell proyek={proyek} onStatusChange={onStatusChange} />
                </TableCell>
                <TableCell className="px-6 py-3.5">
                  <div className="text-sm text-navy-600">
                    {formatDate(proyek.startDate)}
                  </div>
                  {proyek.endDate && (
                    <div className="text-xs text-navy-400">
                      s.d. {formatDate(proyek.endDate)}
                    </div>
                  )}
                </TableCell>
                <TableCell className="px-6 py-3.5 text-center">
                  <Badge
                    variant="outline"
                    className="bg-navy-50 text-navy-600 border-navy-200 rounded-full text-[11px]"
                  >
                    {proyek._count?.rkAnggota ?? 0}
                  </Badge>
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
                            asChild
                          >
                            <Link href={`/proyek/${proyek.id}`}>
                              <Eye className="h-3.5 w-3.5 text-navy-400" />
                            </Link>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Lihat Detail</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                            onClick={() => onEdit(proyek)}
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
                            onClick={() => onDelete(proyek)}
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
          </TableBody>
        </Table>
      </div>

      <div className="border-t border-warm-100">
        <ListPagination
          currentCount={proyekList.length}
          itemLabel="proyek"
          page={page}
          total={total ?? proyekList.length}
          totalPages={totalPages}
          onPageChange={onPageChange ?? (() => undefined)}
        />
      </div>
    </Card>
  );
}
