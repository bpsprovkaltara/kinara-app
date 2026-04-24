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
import { format } from "date-fns";
import {
  usePegawai,
  usePegawaiList,
  useUpdatePegawai,
  useDeletePegawai,
} from "@/presentation/hooks/use-pegawai";
import { useUnitKerjaList } from "@/presentation/hooks/use-unit-kerja";
import { Label } from "@/presentation/components/ui/label";
import { Input } from "@/presentation/components/ui/input";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import {
  getJabatanOptions,
  getGolonganOptions,
  JENIS_JABATAN_OPTIONS,
  STATUS_PEGAWAI_OPTIONS,
} from "@/shared/constants/pegawai.constants";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { updatePegawaiSchema, type UpdatePegawaiFormInput } from "@/shared/validations/pegawai.validation";
import { SubmitHandler } from "react-hook-form";
import { handlePhoneChange } from "@/shared/validations/phone.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import { cn } from "@/shared/utils/cn";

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

const ROLE_OPTIONS = [
  { value: "PPK", label: "PPK" },
  { value: "ADMIN_HR", label: "ADMIN HR" },
  { value: "ATASAN", label: "Atasan" },
  { value: "PEGAWAI", label: "Pegawai" },
  { value: "AUDITOR", label: "Auditor" },
];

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
  const [editOpen, setEditOpen] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<UpdatePegawaiFormInput>({
    resolver: zodResolver(updatePegawaiSchema),
    defaultValues: {
      nip: "",
      nipBps: "",
      namaLengkap: "",
      nomorHp: "+62",
      jabatan: "",
      jenisJabatan: "" as any,
      golongan: "",
      eselon: "",
      unitKerjaId: "",
      atasanId: "",
      tanggalMasuk: "",
      status: "AKTIF" as any,
      role: "PEGAWAI" as any,
      foto: "",
    },
  });

  const watchJenisJabatan = watch("jenisJabatan");
  const [formError, setFormError] = useState("");

  // Queries
  const { data: pegawaiRes, isLoading, isError } = usePegawai(id);
  const { data: unitKerjaData } = useUnitKerjaList();
  const { data: listData } = usePegawaiList({ status: "AKTIF", limit: "100" });

  const unitKerjaList = unitKerjaData?.data || [];
  const pegawaiList = listData?.data || [];

  // Mutations
  const updateMutation = useUpdatePegawai();
  const deleteMutation = useDeletePegawai();

  const pegawai = pegawaiRes?.data;


  function openEdit() {
    if (!pegawai) return;
    reset({
      nip: pegawai.nip,
      nipBps: pegawai.nipBps || "",
      namaLengkap: pegawai.namaLengkap,
      nomorHp: pegawai.nomorHp || "+62",
      jabatan: pegawai.jabatan,
      jenisJabatan: pegawai.jenisJabatan as any,
      golongan: pegawai.golongan,
      eselon: pegawai.eselon || "",
      unitKerjaId: pegawai.unitKerjaId,
      atasanId: pegawai.atasanId || "",
      tanggalMasuk: pegawai.tanggalMasuk
        ? (typeof pegawai.tanggalMasuk === 'string' 
            ? pegawai.tanggalMasuk.split("T")[0] 
            : new Date(pegawai.tanggalMasuk).toISOString().split("T")[0])
        : "",
      status: pegawai.status as any,
      role: (pegawai.role as any) || "PEGAWAI",
      foto: pegawai.foto || "",
    });
    setFormError("");
    setEditOpen(true);
  }

  const handleUpdate: SubmitHandler<UpdatePegawaiFormInput> = (values) => {
    setFormError("");
    const validatedData = updatePegawaiSchema.parse(values);
    updateMutation.mutate(
      {
        id,
        ...validatedData,
        nipBps: validatedData.nipBps || undefined,
        nomorHp: validatedData.nomorHp || undefined,
        eselon: validatedData.eselon || undefined,
        atasanId: validatedData.atasanId || undefined,
        foto: validatedData.foto || undefined,
      },
      {
        onSuccess: () => setEditOpen(false),
        onError: (err: any) =>
          setFormError(err.message || "Gagal mengubah pegawai"),
      },
    );
  };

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
                  onClick={openEdit}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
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

        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Pegawai</DialogTitle>
              <DialogDescription>
                Ubah data pegawai. NIP, Email, dan password tidak dapat diubah di sini.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit(handleUpdate)} className="space-y-4 py-2">
              {formError && (
                <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
                  {formError}
                </p>
              )}
              <div className="bg-warm-50 border border-warm-200 rounded-xl p-4">
                <Label className="text-navy-700 mb-1.5 text-xs">NIP (Read-only)</Label>
                <p className="text-sm font-mono text-navy-900">{pegawai.nip}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">NIP BPS (Opsional)</Label>
                  <Input
                    {...register("nipBps")}
                    placeholder="9 digit"
                    maxLength={9}
                    className={cn("rounded-xl border-warm-200", errors.nipBps && "border-red-400")}
                  />
                  <FormError message={errors.nipBps?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Nomor HP</Label>
                  <Controller
                    name="nomorHp"
                    control={control}
                    render={({ field }) => (
                      <Input
                        value={field.value}
                        onChange={(e) => handlePhoneChange(e, field.onChange)}
                        placeholder="+62812..."
                        className={cn("rounded-xl border-warm-200", errors.nomorHp && "border-red-400")}
                      />
                    )}
                  />
                  <FormError message={errors.nomorHp?.message} />
                </div>
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Nama Lengkap</Label>
                <Input
                  {...register("namaLengkap")}
                  placeholder="Nama lengkap pegawai"
                  className={cn("rounded-xl border-warm-200", errors.namaLengkap && "border-red-400")}
                />
                <FormError message={errors.namaLengkap?.message} />
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Jenis Jabatan</Label>
                <Controller
                  name="jenisJabatan"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => {
                        field.onChange(v);
                        setValue("jabatan", "");
                        setValue("golongan", "");
                      }}
                    >
                      <SelectTrigger className={cn("rounded-xl border-warm-200", errors.jenisJabatan && "border-red-400")}>
                        <SelectValue placeholder="Pilih jenis jabatan" />
                      </SelectTrigger>
                      <SelectContent>
                        {JENIS_JABATAN_OPTIONS.map((j) => (
                          <SelectItem key={j.value} value={j.value}>
                            {j.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FormError message={errors.jenisJabatan?.message} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Jabatan</Label>
                  <Controller
                    name="jabatan"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={!watchJenisJabatan}
                      >
                        <SelectTrigger className={cn("rounded-xl border-warm-200", errors.jabatan && "border-red-400")}>
                          <SelectValue placeholder="Pilih jabatan" />
                        </SelectTrigger>
                        <SelectContent>
                          {getJabatanOptions(watchJenisJabatan || "").map((j) => (
                            <SelectItem key={j.value} value={j.value}>
                              {j.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={errors.jabatan?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Golongan</Label>
                  <Controller
                    name="golongan"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={!watchJenisJabatan}
                      >
                        <SelectTrigger className={cn("rounded-xl border-warm-200", errors.golongan && "border-red-400")}>
                          <SelectValue placeholder="Pilih golongan" />
                        </SelectTrigger>
                        <SelectContent>
                          {getGolonganOptions(watchJenisJabatan || "").map((g) => (
                            <SelectItem key={g.value} value={g.value}>
                              {g.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={errors.golongan?.message} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Eselon (Opsional)</Label>
                  <Input
                    {...register("eselon")}
                    placeholder="Contoh: III"
                    className={cn("rounded-xl border-warm-200", errors.eselon && "border-red-400")}
                  />
                  <FormError message={errors.eselon?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Tanggal Masuk</Label>
                  <Controller
                    name="tanggalMasuk"
                    control={control}
                    render={({ field }) => (
                      <DatePicker
                        date={field.value ? new Date(field.value) : undefined}
                        onSelect={(date) =>
                          field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                        }
                        className={cn("rounded-xl border-warm-200", errors.tanggalMasuk && "border-red-400")}
                      />
                    )}
                  />
                  <FormError message={errors.tanggalMasuk?.message} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Unit Kerja</Label>
                  <Controller
                    name="unitKerjaId"
                    control={control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className={cn("rounded-xl border-warm-200", errors.unitKerjaId && "border-red-400")}>
                          <SelectValue placeholder="Pilih unit kerja" />
                        </SelectTrigger>
                        <SelectContent>
                          {unitKerjaList.map((uk: any) => (
                            <SelectItem key={uk.id} value={uk.id}>
                              {uk.code} - {uk.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={errors.unitKerjaId?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Atasan (Opsional)</Label>
                  <Controller
                    name="atasanId"
                    control={control}
                    render={({ field }) => (
                      <Select value={field.value || undefined} onValueChange={field.onChange}>
                        <SelectTrigger className="rounded-xl border-warm-200">
                          <SelectValue placeholder="Tidak ada atasan" />
                        </SelectTrigger>
                        <SelectContent>
                          {pegawaiList
                            .filter((p: any) => p.status === "AKTIF" && p.id !== id)
                            .map((p: any) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.namaLengkap} - {p.jabatan}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={errors.atasanId?.message} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Role</Label>
                  <Controller
                    name="role"
                    control={control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className={cn("rounded-xl border-warm-200", errors.role && "border-red-400")}>
                          <SelectValue placeholder="Pilih role" />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLE_OPTIONS.map((r) => (
                            <SelectItem key={r.value} value={r.value}>
                              {r.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={errors.role?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Status</Label>
                  <Controller
                    name="status"
                    control={control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className={cn("rounded-xl border-warm-200", errors.status && "border-red-400")}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_PEGAWAI_OPTIONS.map((s) => (
                            <SelectItem key={s.value} value={s.value}>
                              {s.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={errors.status?.message} />
                </div>
              </div>
            </form>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setEditOpen(false)}>
                Batal
              </Button>
              <Button
                onClick={handleSubmit(handleUpdate)}
                disabled={updateMutation.isPending}
              >
                {updateMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  "Simpan Perubahan"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
