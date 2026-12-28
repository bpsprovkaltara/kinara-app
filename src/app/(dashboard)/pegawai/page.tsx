"use client";


/**
 * Modul: Halaman: /pegawai
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { useState } from "react";
import { useSession } from "next-auth/react";
import { isAdminRole, isSuperAdminRole } from "@/shared/constants/role.constants";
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
  AlertTriangle,
} from "lucide-react";

import { StatCard } from "@/presentation/components/shared/stat-card";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Button } from "@/presentation/components/registry-ui/button";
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

import { STATUS_BADGE_STYLES } from "@/presentation/components/pegawai/pegawai-detail.helpers";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { DataTableCard } from "@/presentation/components/patterns/data-table-card";
import { EmptyState } from "@/presentation/components/shared/empty-state";

import dynamic from "next/dynamic";

const CreatePegawaiModal = dynamic(() => import("@/presentation/components/pegawai/create-pegawai-modal").then((mod) => mod.CreatePegawaiModal), { ssr: false });
const DeletePegawaiModal = dynamic(() => import("@/presentation/components/pegawai/delete-pegawai-modal").then((mod) => mod.DeletePegawaiModal), { ssr: false });
const ToggleActiveModal = dynamic(() => import("@/presentation/components/pegawai/toggle-active-modal").then(mod => mod.ToggleActiveModal), { ssr: false });
const ResetPasswordModal = dynamic(() => import("@/presentation/components/pegawai/reset-password-modal").then(mod => mod.ResetPasswordModal), { ssr: false });

function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={STATUS_BADGE_STYLES[status] || "bg-muted text-content-secondary border-border-default"}
    >
      {STATUS_PEGAWAI_OPTIONS.find((s) => s.value === status)?.label || status}
    </Badge>
  );
}

export default function PegawaiPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const canSyncMenara = isAdminRole(session?.user?.pegawai?.role);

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

  const { data: listData, isLoading, isError, refetch } = usePegawaiList(filters);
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
            iconBgColor="bg-brand-primary/10"
            iconColor="text-brand-primary"
            subtitle="Terdaftar"
          />
          <StatCard
            title="Pegawai Aktif"
            value={totalAktif}
            icon={Users2}
            iconBgColor="bg-feedback-success-bg"
            iconColor="text-feedback-success"
            subtitle="Status aktif"
          />
          <StatCard
            title="Unit Kerja"
            value={uniqueUnitKerja}
            icon={Building2}
            iconBgColor="bg-feedback-warning-bg"
            iconColor="text-feedback-warning"
            subtitle="Terisi pegawai"
          />
        </div>

        {/* Toolbar */}
        {canSyncMenara && (
          <SectionCard
            title="Sinkronisasi Menara"
            icon={<RefreshCw />}
            action={
              <Button onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending}>
                <RefreshCw className={`h-4 w-4 ${syncMutation.isPending ? "animate-spin" : ""}`} />
                {/* Di layar sempit hanya ikon, agar judul kartu tidak terpotong. */}
                <span className="sr-only sm:not-sr-only">Sync dari Menara</span>
              </Button>
            }
          >
            <p className="text-xs text-content-secondary">
              {syncStatus?.lastSuccessAt ? `Terakhir berhasil ${new Date(syncStatus.lastSuccessAt).toLocaleString("id-ID")}` : "Belum pernah berhasil"}
              {syncStatus?.isStale && <span className="ml-2 text-feedback-warning">Data lebih dari 30 menit</span>}
            </p>
            {syncMutation.isSuccess && (
              <p className="mt-1 text-xs text-feedback-success" role="status">
                Sinkronisasi selesai: {String(syncMutation.data.data?.created ?? 0)} baru, {String(syncMutation.data.data?.updated ?? 0)} diperbarui, {String(syncMutation.data.data?.deactivated ?? 0)} dinonaktifkan.
              </p>
            )}
            {syncMutation.isError && <p className="mt-1 text-xs text-feedback-danger" role="alert">Sinkronisasi gagal. Periksa status integrasi.</p>}
          </SectionCard>
        )}

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-content-tertiary" aria-hidden="true" />
              <Input
                placeholder="Cari nama/NIP..."
                aria-label="Cari nama/NIP"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>
            <Select
              value={filterStatus}
              onValueChange={(v) => {
                setFilterStatus(v === "ALL" ? "" : v);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-36 data-[placeholder]:text-content-secondary" aria-label="Filter status">
                <SlidersHorizontal className="h-4 w-4 mr-1 text-content-tertiary" aria-hidden="true" />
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
              <SelectTrigger className="w-44 data-[placeholder]:text-content-secondary" aria-label="Filter jenis jabatan">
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
        <DataTableCard
          footer={
            <>
              <p className="text-xs text-content-secondary">
                Menampilkan {pegawaiList.length} dari {totalPegawai} pegawai
              </p>
              <nav aria-label="Paginasi pegawai" className="flex items-center gap-1">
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
                    aria-current={p === page ? "page" : undefined}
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
              </nav>
            </>
          }
        >
          {/* Kosong/galat di luar tabel agar tidak ikut tergulir horizontal di layar sempit. */}
          {!isLoading && isError ? (
            <EmptyState
              icon={AlertTriangle}
              title="Gagal memuat data pegawai"
              description="Periksa koneksi lalu coba lagi."
              action={
                <Button variant="outline" size="sm" onClick={() => void refetch()}>
                  Coba lagi
                </Button>
              }
            />
          ) : !isLoading && pegawaiList.length === 0 ? (
            <EmptyState
              icon={Users2}
              title="Belum ada data pegawai"
              description={searchQuery || filterStatus || filterJenisJabatan ? "Tidak ada pegawai yang cocok dengan filter." : undefined}
            />
          ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6 w-32">NIP</TableHead>
                <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6">Nama</TableHead>
                <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6">Jabatan</TableHead>
                <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6">Unit Kerja</TableHead>
                <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium px-6 w-24">Status</TableHead>
                <TableHead className="px-6 w-12">
                  <span className="sr-only">Aksi</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12" aria-busy="true">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-content-tertiary" aria-hidden="true" />
                    <p className="text-sm text-content-secondary mt-2">Memuat data...</p>
                  </TableCell>
                </TableRow>
              ) : (
                pegawaiList.map((pegawai: PegawaiData) => (
                  <TableRow key={pegawai.id} className="hover:bg-muted/50">
                    <TableCell className="px-6 py-4">
                      <p className="text-sm font-mono text-content-primary">
                        {pegawai.nip}
                      </p>
                      <p className="text-xs font-mono text-content-secondary mt-1">
                        {pegawai.nipBps ? `BPS: ${pegawai.nipBps}` : "-"}
                      </p>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <div>
                        <p className="font-medium text-content-primary">
                          {pegawai.namaLengkap}
                        </p>
                        {pegawai.menaraPegawaiId && (
                          <Badge variant="outline" className="mt-1 text-[10px]">
                            Sumber: Menara
                          </Badge>
                        )}
                        <p className="text-xs text-content-secondary mt-0.5">
                          {pegawai.email}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-content-primary">
                      {pegawai.jabatan}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-content-primary">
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
                                className="h-8 w-8 opacity-50 hover:opacity-100 focus-visible:opacity-100"
                                aria-label="Lihat Detail"
                                onClick={() => router.push(`/pegawai/${pegawai.id}`)}
                              >
                                <Eye className="h-3.5 w-3.5 text-content-secondary" aria-hidden="true" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Lihat Detail</TooltipContent>
                          </Tooltip>
                          {/* Akun Super Admin hanya dikelola Super Admin (ditegakkan server). */}
                          {(isSuperAdminRole(session?.user?.pegawai?.role) || !isSuperAdminRole(pegawai.role)) && (
                            <>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 opacity-50 hover:opacity-100 focus-visible:opacity-100"
                                    aria-label={pegawai.user?.isActive !== false ? "Nonaktifkan" : "Aktifkan"}
                                    onClick={() => openToggleActive(pegawai)}
                                  >
                                    {pegawai.user?.isActive !== false ? (
                                      <ToggleRight className="h-3.5 w-3.5 text-feedback-success" aria-hidden="true" />
                                    ) : (
                                      <ToggleLeft className="h-3.5 w-3.5 text-content-secondary" aria-hidden="true" />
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
                                    className="h-8 w-8 opacity-50 hover:opacity-100 focus-visible:opacity-100"
                                    aria-label="Reset Password"
                                    onClick={() => openResetPassword(pegawai)}
                                  >
                                    <KeyRound className="h-3.5 w-3.5 text-feedback-warning" aria-hidden="true" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Reset Password</TooltipContent>
                              </Tooltip>
                              {syncStatus?.readOnly === false && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Hapus" onClick={() => { setSelectedPegawai(pegawai); setDeleteOpen(true); }}>
                                      <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Hapus</TooltipContent>
                                </Tooltip>
                              )}
                            </>
                          )}
                        </div>
                      </TooltipProvider>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          )}
        </DataTableCard>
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
