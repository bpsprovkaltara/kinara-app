"use client";


/**
 * Modul: Halaman: /pegawai
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  SlidersHorizontal,
  UserCog,
  Users2,
  Building2,
  Loader2,
  Eye,
  KeyRound,
  ToggleLeft,
  ToggleRight,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { Input } from "@/presentation/components/registry-ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/registry-ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import {
  usePegawaiList,
  PegawaiData,
} from "@/presentation/hooks/use-pegawai";
import { useMenaraSyncStatus, useRunMenaraIncremental } from "@/presentation/hooks/use-menara-sync";
import {
  JENIS_JABATAN_OPTIONS,
  STATUS_PEGAWAI_OPTIONS,
} from "@/shared/constants/pegawai.constants";

import dynamic from "next/dynamic";

const CreatePegawaiModal = dynamic(() => import("@/presentation/components/pegawai/create-pegawai-modal").then((mod) => mod.CreatePegawaiModal), { ssr: false });
const DeletePegawaiModal = dynamic(() => import("@/presentation/components/pegawai/delete-pegawai-modal").then((mod) => mod.DeletePegawaiModal), { ssr: false });
const ToggleActiveModal = dynamic(() => import("@/presentation/components/pegawai/toggle-active-modal").then(mod => mod.ToggleActiveModal), { ssr: false });
const ResetPasswordModal = dynamic(() => import("@/presentation/components/pegawai/reset-password-modal").then(mod => mod.ResetPasswordModal), { ssr: false });

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    AKTIF: "bg-emerald-50 text-emerald-700 border-emerald-200",
    CUTI: "bg-amber-50 text-amber-700 border-amber-200",
    PENSIUN: "bg-navy-50 text-navy-600 border-navy-200",
    PINDAH: "bg-blue-50 text-blue-700 border-blue-200",
    NON_AKTIF: "bg-red-50 text-red-600 border-red-200",
  };

  return (
    <Badge
      variant="outline"
      className={`${styles[status] || "bg-warm-100 text-navy-500 border-warm-200"} rounded-full text-[11px]`}
    >
      {STATUS_PEGAWAI_OPTIONS.find((s) => s.value === status)?.label || status}
    </Badge>
  );
}

export default function PegawaiPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const canSyncMenara = ["PPK", "ADMIN_HR"].includes(session?.user?.pegawai?.role ?? "");

  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterJenisJabatan, setFilterJenisJabatan] = useState<string>("");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [toggleActiveOpen, setToggleActiveOpen] = useState(false);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [selectedPegawai, setSelectedPegawai] = useState<PegawaiData | null>(null);

  const filters: Record<string, string> = {};
  if (searchQuery) filters.search = searchQuery;
  if (filterStatus) filters.status = filterStatus;
  if (filterJenisJabatan) filters.jenisJabatan = filterJenisJabatan;
  filters.page = String(page);
  filters.limit = "20";

  const { data: listData, isLoading } = usePegawaiList(filters);
  const { data: syncResponse } = useMenaraSyncStatus(canSyncMenara);
  const syncMutation = useRunMenaraIncremental();
  const syncStatus = syncResponse?.data;

  const pegawaiList = listData?.data || [];
  const totalPegawai = listData?.total || 0;
  const totalAktif = pegawaiList.filter(
    (p: PegawaiData) => p.status === "AKTIF",
  ).length;
  const uniqueUnitKerja = new Set(pegawaiList.map((p: PegawaiData) => p.unitKerjaId))
    .size;
  const totalPages = Math.max(1, Math.ceil(totalPegawai / 20));

  
  function openToggleActive(pegawai: PegawaiData) {
    setSelectedPegawai(pegawai);
    setToggleActiveOpen(true);
  }

  function openResetPassword(pegawai: PegawaiData) {
    setSelectedPegawai(pegawai);
    setResetPasswordOpen(true);
  }

  return (
    <>
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            title="Total Pegawai"
            value={totalPegawai}
            icon={UserCog}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle="Terdaftar"
          />
          <StatCard
            title="Pegawai Aktif"
            value={totalAktif}
            icon={Users2}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-600"
            subtitle="Status aktif"
          />
          <StatCard
            title="Unit Kerja"
            value={uniqueUnitKerja}
            icon={Building2}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-600"
            subtitle="Terisi pegawai"
          />
        </div>

        {/* Toolbar */}
        {canSyncMenara && (
          <Card className="border-warm-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-navy-900">Sinkronisasi Menara</p>
                <p className="text-xs text-navy-500">
                  {syncStatus?.lastSuccessAt ? `Terakhir berhasil ${new Date(syncStatus.lastSuccessAt).toLocaleString("id-ID")}` : "Belum pernah berhasil"}
                  {syncStatus?.isStale && <span className="ml-2 text-amber-600">Data lebih dari 30 menit</span>}
                </p>
                {syncMutation.isSuccess && (
                  <p className="mt-1 text-xs text-emerald-600">
                    Sinkronisasi selesai: {String(syncMutation.data.data?.created ?? 0)} baru, {String(syncMutation.data.data?.updated ?? 0)} diperbarui, {String(syncMutation.data.data?.deactivated ?? 0)} dinonaktifkan.
                  </p>
                )}
                {syncMutation.isError && <p className="mt-1 text-xs text-red-600">Sinkronisasi gagal. Periksa status integrasi.</p>}
              </div>
              <Button onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending}>
                <RefreshCw className={`h-4 w-4 ${syncMutation.isPending ? "animate-spin" : ""}`} />
                Sync dari Menara
              </Button>
            </div>
          </Card>
        )}

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari nama/NIP..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                className="pl-9 w-64 border-warm-200 rounded-lg"
              />
            </div>
            <Select
              value={filterStatus}
              onValueChange={(v) => {
                setFilterStatus(v === "ALL" ? "" : v);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-36 border-warm-200 rounded-lg">
                <SlidersHorizontal className="h-4 w-4 mr-1 text-navy-400" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                {STATUS_PEGAWAI_OPTIONS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={filterJenisJabatan}
              onValueChange={(v) => {
                setFilterJenisJabatan(v === "ALL" ? "" : v);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-44 border-warm-200 rounded-lg">
                <SelectValue placeholder="Jenis Jabatan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Jabatan</SelectItem>
                {JENIS_JABATAN_OPTIONS.map((j) => (
                  <SelectItem key={j.value} value={j.value}>
                    {j.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {syncStatus?.readOnly === false && (
            <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" />Tambah Pegawai</Button>
          )}
        </div>

        {/* Table */}
        <Card className="border-warm-200 overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-warm-50 hover:bg-warm-50">
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-32">
                    NIP
                  </TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                    Nama
                  </TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                    Jabatan
                  </TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6">
                    Unit Kerja
                  </TableHead>
                  <TableHead className="text-navy-500 text-xs uppercase tracking-wider font-medium px-6 w-24">
                    Status
                  </TableHead>
                  <TableHead className="px-6 w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-navy-400" />
                      <p className="text-sm text-navy-400 mt-2">
                        Memuat data...
                      </p>
                    </TableCell>
                  </TableRow>
                ) : pegawaiList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12">
                      <p className="text-sm text-navy-400">
                        Belum ada data pegawai
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  pegawaiList.map((pegawai: PegawaiData) => (
                    <TableRow key={pegawai.id} className="hover:bg-warm-50/50">
                      <TableCell className="px-6 py-4">
                        <p className="text-sm font-mono text-navy-700">
                          {pegawai.nip}
                        </p>
                        <p className="text-xs font-mono text-navy-400 mt-1">
                          {pegawai.nipBps ? `BPS: ${pegawai.nipBps}` : "-"}
                        </p>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <div>
                          <p className="font-medium text-navy-900">
                            {pegawai.namaLengkap}
                          </p>
                          {pegawai.menaraPegawaiId && (
                            <Badge variant="outline" className="mt-1 text-[10px]">
                              Sumber: Menara
                            </Badge>
                          )}
                          <p className="text-xs text-navy-400 mt-0.5">
                            {pegawai.email}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-sm text-navy-700">
                        {pegawai.jabatan}
                      </TableCell>
                      <TableCell className="px-6 py-4 text-sm text-navy-700">
                        {pegawai.unitKerja?.name || "-"}
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <StatusBadge status={pegawai.status} />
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
                                  onClick={() => router.push(`/pegawai/${pegawai.id}`)}
                                >
                                  <Eye className="h-3.5 w-3.5 text-navy-400" />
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
                                  onClick={() => openToggleActive(pegawai)}
                                >
                                  {pegawai.user?.isActive !== false ? (
                                    <ToggleRight className="h-3.5 w-3.5 text-emerald-500" />
                                  ) : (
                                    <ToggleLeft className="h-3.5 w-3.5 text-navy-400" />
                                  )}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {pegawai.user?.isActive !== false ? "Nonaktifkan" : "Aktifkan"}
                              </TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-navy-50"
                                  onClick={() => openResetPassword(pegawai)}
                                >
                                  <KeyRound className="h-3.5 w-3.5 text-amber-500" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Reset Password</TooltipContent>
                            </Tooltip>
                            {syncStatus?.readOnly === false && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button variant="ghost" size="icon" onClick={() => { setSelectedPegawai(pegawai); setDeleteOpen(true); }}>
                                    <Trash2 className="h-3.5 w-3.5 text-red-400" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Hapus</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        </TooltipProvider>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-6 py-3 border-t border-warm-100">
            <p className="text-xs text-navy-400">
              Menampilkan {pegawaiList.length} dari {totalPegawai} pegawai
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="text-xs"
              >
                Sebelumnya
              </Button>
              {Array.from(
                { length: Math.min(totalPages, 5) },
                (_, i) => i + 1,
              ).map((p) => (
                <Button
                  key={p}
                  variant={p === page ? "default" : "ghost"}
                  size="sm"
                  className="text-xs h-8 w-8 p-0"
                  onClick={() => setPage(p)}
                >
                  {p}
                </Button>
              ))}
              <Button
                variant="ghost"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="text-xs"
              >
                Selanjutnya
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <CreatePegawaiModal isOpen={createOpen} onClose={() => setCreateOpen(false)} />
      <DeletePegawaiModal isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} pegawai={selectedPegawai} />

      <ToggleActiveModal 
        isOpen={toggleActiveOpen} 
        onClose={() => setToggleActiveOpen(false)} 
        pegawai={selectedPegawai}
      />

      <ResetPasswordModal 
        isOpen={resetPasswordOpen} 
        onClose={() => setResetPasswordOpen(false)} 
        pegawai={selectedPegawai}
      />
    </>
  );
}
