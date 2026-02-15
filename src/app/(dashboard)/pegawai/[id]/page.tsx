"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { AvatarInitials } from "@/presentation/components/shared/avatar-initials";
import { Card, CardContent } from "@/presentation/components/ui/card";
import { Button } from "@/presentation/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/presentation/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/presentation/components/ui/breadcrumb";
import { Badge } from "@/presentation/components/ui/badge";
import {
  Pencil,
  Loader2,
  AlertTriangle,
  Trash2,
  ArrowLeft,
  User,
  Building,
  Calendar,
  Award,
} from "lucide-react";
import {
  usePegawai,
  useDeletePegawai,
} from "@/presentation/hooks/use-pegawai";

const STATUS_BADGE_STYLES: Record<string, string> = {
  AKTIF: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CUTI: "bg-amber-50 text-amber-700 border-amber-200",
  PENSIUN: "bg-navy-50 text-navy-600 border-navy-200",
  PINDAH: "bg-blue-50 text-blue-700 border-blue-200",
  NON_AKTIF: "bg-red-50 text-red-600 border-red-200",
};

const STATUS_LABELS: Record<string, string> = {
  AKTIF: "Aktif",
  CUTI: "Cuti",
  PENSIUN: "Pensiun",
  PINDAH: "Pindah",
  NON_AKTIF: "Non-Aktif",
};

const JENIS_JABATAN_LABELS: Record<string, string> = {
  JPT: "Jabatan Pimpinan Tinggi",
  ADMINISTRATOR: "Administrator",
  PENGAWAS: "Pengawas",
  PELAKSANA: "Pelaksana",
  FUNGSIONAL: "Fungsional",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={`${STATUS_BADGE_STYLES[status] || "bg-warm-100 text-navy-500 border-warm-200"} rounded-full text-[11px]`}
    >
      {STATUS_LABELS[status] || status}
    </Badge>
  );
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function calculateMasaKerja(tanggalMasuk?: string | null): string {
  if (!tanggalMasuk) return "-";
  const start = new Date(tanggalMasuk);
  const now = new Date();
  const years = now.getFullYear() - start.getFullYear();
  const months = now.getMonth() - start.getMonth();

  let totalMonths = years * 12 + months;
  const displayYears = Math.floor(totalMonths / 12);
  const displayMonths = totalMonths % 12;

  if (displayYears > 0 && displayMonths > 0) {
    return `${displayYears} tahun ${displayMonths} bulan`;
  } else if (displayYears > 0) {
    return `${displayYears} tahun`;
  } else {
    return `${displayMonths} bulan`;
  }
}

export default function PegawaiDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [deleteOpen, setDeleteOpen] = useState(false);

  // Queries
  const { data: pegawaiRes, isLoading, isError } = usePegawai(id);

  // Mutations
  const deleteMutation = useDeletePegawai();

  const pegawai = pegawaiRes?.data;

  async function handleDelete() {
    try {
      await deleteMutation.mutateAsync(id);
      router.push("/pegawai");
    } catch {
      // Error handled by mutation state
    }
  }

  // --- Loading ---
  if (isLoading) {
    return (
      <AppShell title="Detail Pegawai" description="">
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
          <p className="text-sm text-navy-500">Memuat data pegawai...</p>
        </div>
      </AppShell>
    );
  }

  // --- Error ---
  if (isError || !pegawai) {
    return (
      <AppShell title="Detail Pegawai" description="">
        <div className="flex flex-col items-center justify-center py-24">
          <AlertTriangle className="h-8 w-8 text-red-400 mb-3" />
          <p className="text-sm text-red-600 mb-4">Pegawai tidak ditemukan</p>
          <Button variant="outline" asChild>
            <Link href="/pegawai">
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Daftar
            </Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Detail Pegawai" description="">
      <div className="space-y-6">
        {/* Breadcrumb */}
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/pegawai">Pegawai</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{pegawai.namaLengkap}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        {/* Hero Card */}
        <Card className="border-warm-200">
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
              <div className="flex-1">
                <div className="flex items-start gap-4 mb-4">
                  <AvatarInitials name={pegawai.namaLengkap} size="lg" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h2 className="text-xl font-bold text-navy-900">
                        {pegawai.namaLengkap}
                      </h2>
                      <StatusBadge status={pegawai.status} />
                    </div>
                    <p className="text-sm text-navy-500 mb-1">
                      {pegawai.jabatan}
                    </p>
                    <p className="text-xs text-navy-400 font-mono">
                      NIP: {pegawai.nip}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-6 text-sm">
                  <div>
                    <p className="text-xs text-navy-400">Email</p>
                    <p className="font-medium text-navy-800">
                      {pegawai.user?.email || "-"}
                    </p>
                  </div>
                  {pegawai.nomorHp && (
                    <div>
                      <p className="text-xs text-navy-400">Nomor HP</p>
                      <p className="font-medium text-navy-800">
                        {pegawai.nomorHp}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-navy-400">Unit Kerja</p>
                    <p className="font-medium text-navy-800">
                      {pegawai.unitKerja?.name || "-"}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                >
                  <Link href="/pegawai">
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-red-200 text-red-600 hover:bg-red-50"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Golongan"
            value={pegawai.golongan}
            icon={Award}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
          />
          <StatCard
            title="Jenis Jabatan"
            value={JENIS_JABATAN_LABELS[pegawai.jenisJabatan] || pegawai.jenisJabatan}
            icon={User}
            iconBgColor="bg-sky-50"
            iconColor="text-sky-700"
          />
          <StatCard
            title="Unit Kerja"
            value={pegawai.unitKerja?.code || "-"}
            icon={Building}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-700"
          />
          <StatCard
            title="Masa Kerja"
            value={calculateMasaKerja(pegawai.tanggalMasuk)}
            icon={Calendar}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
          />
        </div>

        {/* Tabs */}
        <Tabs defaultValue="info">
          <TabsList>
            <TabsTrigger value="info">Informasi</TabsTrigger>
            <TabsTrigger value="kepegawaian">Kepegawaian</TabsTrigger>
          </TabsList>

          {/* Informasi Tab */}
          <TabsContent value="info">
            <Card className="border-warm-200">
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-sm font-semibold text-navy-700 mb-3">
                      Data Pribadi
                    </h3>
                    <dl className="space-y-3">
                      <div>
                        <dt className="text-xs text-navy-400">NIP</dt>
                        <dd className="text-sm font-mono font-medium text-navy-900">
                          {pegawai.nip}
                        </dd>
                      </div>
                      {pegawai.nipBps && (
                        <div>
                          <dt className="text-xs text-navy-400">NIP BPS</dt>
                          <dd className="text-sm font-mono font-medium text-navy-900">
                            {pegawai.nipBps}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-xs text-navy-400">Nama Lengkap</dt>
                        <dd className="text-sm font-medium text-navy-900">
                          {pegawai.namaLengkap}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-navy-400">Email</dt>
                        <dd className="text-sm text-navy-700">
                          {pegawai.user?.email || "-"}
                        </dd>
                      </div>
                      {pegawai.nomorHp && (
                        <div>
                          <dt className="text-xs text-navy-400">Nomor HP</dt>
                          <dd className="text-sm text-navy-700">
                            {pegawai.nomorHp}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-xs text-navy-400">Status</dt>
                        <dd>
                          <StatusBadge status={pegawai.status} />
                        </dd>
                      </div>
                    </dl>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-navy-700 mb-3">
                      Unit Organisasi
                    </h3>
                    <dl className="space-y-3">
                      <div>
                        <dt className="text-xs text-navy-400">Unit Kerja</dt>
                        <dd className="text-sm font-medium text-navy-900">
                          {pegawai.unitKerja?.code} - {pegawai.unitKerja?.name || "-"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-navy-400">Tanggal Masuk</dt>
                        <dd className="text-sm text-navy-700">
                          {formatDate(pegawai.tanggalMasuk)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-navy-400">Masa Kerja</dt>
                        <dd className="text-sm text-navy-700">
                          {calculateMasaKerja(pegawai.tanggalMasuk)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-navy-400">Dibuat</dt>
                        <dd className="text-sm text-navy-700">
                          {formatDate(pegawai.createdAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-navy-400">Diperbarui</dt>
                        <dd className="text-sm text-navy-700">
                          {formatDate(pegawai.updatedAt)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Kepegawaian Tab */}
          <TabsContent value="kepegawaian">
            <Card className="border-warm-200">
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-sm font-semibold text-navy-700 mb-3">
                      Jabatan & Pangkat
                    </h3>
                    <dl className="space-y-3">
                      <div>
                        <dt className="text-xs text-navy-400">Jabatan</dt>
                        <dd className="text-sm font-medium text-navy-900">
                          {pegawai.jabatan}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-navy-400">Jenis Jabatan</dt>
                        <dd className="text-sm text-navy-700">
                          {JENIS_JABATAN_LABELS[pegawai.jenisJabatan] || pegawai.jenisJabatan}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-navy-400">Golongan</dt>
                        <dd className="text-sm font-medium text-navy-900">
                          {pegawai.golongan}
                        </dd>
                      </div>
                      {pegawai.eselon && (
                        <div>
                          <dt className="text-xs text-navy-400">Eselon</dt>
                          <dd className="text-sm text-navy-700">
                            {pegawai.eselon}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-navy-700 mb-3">
                      Struktur Organisasi
                    </h3>
                    <dl className="space-y-3">
                      <div>
                        <dt className="text-xs text-navy-400">Unit Kerja</dt>
                        <dd className="text-sm font-medium text-navy-900">
                          {pegawai.unitKerja?.name || "-"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-navy-400">Kode Unit</dt>
                        <dd className="text-sm font-mono text-navy-700">
                          {pegawai.unitKerja?.code || "-"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-navy-400">Atasan</dt>
                        <dd className="text-sm text-navy-700">
                          {pegawai.atasan
                            ? `${pegawai.atasan.namaLengkap} (${pegawai.atasan.jabatan})`
                            : "Tidak ada"}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* ==================== DELETE DIALOG ==================== */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-red-600">Hapus Pegawai</DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin menghapus pegawai{" "}
                <strong>{pegawai.namaLengkap}</strong>? Akun pengguna akan
                dinonaktifkan.
              </DialogDescription>
            </DialogHeader>
            {deleteMutation.isError && (
              <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                Gagal menghapus pegawai. Silakan coba lagi.
              </p>
            )}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  "Hapus Pegawai"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
