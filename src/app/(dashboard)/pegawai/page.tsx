"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  SlidersHorizontal,
  Pencil,
  Trash2,
  UserCog,
  Users2,
  Building2,
  Loader2,
  Eye,
  KeyRound,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { format } from "date-fns";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { Badge } from "@/presentation/components/ui/badge";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import {
  usePegawaiList,
  useCreatePegawai,
  useUpdatePegawai,
  useDeletePegawai,
  useTogglePegawaiActive,
  useResetPegawaiPassword,
} from "@/presentation/hooks/use-pegawai";
import { useUnitKerjaList } from "@/presentation/hooks/use-unit-kerja";
import {
  getJabatanOptions,
  getGolonganOptions,
  JENIS_JABATAN_OPTIONS,
  STATUS_PEGAWAI_OPTIONS,
} from "@/shared/constants/pegawai.constants";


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

const initialFormState = {
  email: "",
  password: "",
  nip: "",
  nipBps: "",
  namaLengkap: "",
  nomorHp: "",
  jabatan: "",
  jenisJabatan: "",
  golongan: "",
  eselon: "",
  unitKerjaId: "",
  atasanId: "",
  tanggalMasuk: "",
  foto: "",
  status: "AKTIF",
  role: "PEGAWAI",
};

const ROLE_OPTIONS = [
  { value: "PPK", label: "PPK" },
  { value: "ADMIN_HR", label: "ADMIN HR" },
  { value: "ATASAN", label: "Atasan" },
  { value: "PEGAWAI", label: "Pegawai" },
  { value: "AUDITOR", label: "Auditor" },
];

export default function PegawaiPage() {
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterJenisJabatan, setFilterJenisJabatan] = useState<string>("");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [toggleActiveOpen, setToggleActiveOpen] = useState(false);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [selectedPegawai, setSelectedPegawai] = useState<any>(null);
  const [form, setForm] = useState(initialFormState);
  const [formError, setFormError] = useState("");

  const filters: Record<string, string> = {};
  if (searchQuery) filters.search = searchQuery;
  if (filterStatus) filters.status = filterStatus;
  if (filterJenisJabatan) filters.jenisJabatan = filterJenisJabatan;
  filters.page = String(page);
  filters.limit = "20";

  const { data: listData, isLoading, error } = usePegawaiList(filters);
  const { data: unitKerjaData } = useUnitKerjaList();
  const unitKerjaList = unitKerjaData?.data || [];
  const createMutation = useCreatePegawai();
  const updateMutation = useUpdatePegawai();
  const deleteMutation = useDeletePegawai();
  const toggleActiveMutation = useTogglePegawaiActive();
  const resetPasswordMutation = useResetPegawaiPassword();

  const pegawaiList = listData?.data || [];
  const totalPegawai = listData?.total || 0;
  const totalAktif = pegawaiList.filter(
    (p: any) => p.status === "AKTIF",
  ).length;
  const uniqueUnitKerja = new Set(pegawaiList.map((p: any) => p.unitKerjaId))
    .size;
  const totalPages = Math.max(1, Math.ceil(totalPegawai / 20));

  function handleFormChange(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormError("");
  }

  function openCreate() {
    setForm({ ...initialFormState });
    setFormError("");
    setCreateOpen(true);
  }

  function openEdit(pegawai: any) {
    setSelectedPegawai(pegawai);
    setForm({
      email: "",
      password: "",
      nip: pegawai.nip,
      nipBps: pegawai.nipBps || "",
      namaLengkap: pegawai.namaLengkap,
      nomorHp: pegawai.nomorHp || "",
      jabatan: pegawai.jabatan,
      jenisJabatan: pegawai.jenisJabatan,
      golongan: pegawai.golongan,
      eselon: pegawai.eselon || "",
      unitKerjaId: pegawai.unitKerjaId,
      atasanId: pegawai.atasanId || "",
      tanggalMasuk: pegawai.tanggalMasuk
        ? new Date(pegawai.tanggalMasuk).toISOString().split("T")[0]
        : "",
      foto: pegawai.foto || "",
      status: pegawai.status,
      role: pegawai.role || "PEGAWAI",
    });
    setFormError("");
    setEditOpen(true);
  }

  function openDelete(pegawai: any) {
    setSelectedPegawai(pegawai);
    setDeleteOpen(true);
  }

  async function handleCreate() {
    setFormError("");
    createMutation.mutate(
      {
        unitKerjaId: form.unitKerjaId || undefined,
        role: form.role,
        email: form.email,
        password: form.password,
        nip: form.nip,
        nipBps: form.nipBps || undefined,
        namaLengkap: form.namaLengkap,
        nomorHp: form.nomorHp || undefined,
        jabatan: form.jabatan,
        jenisJabatan: form.jenisJabatan,
        golongan: form.golongan,
        eselon: form.eselon || undefined,
        atasanId: form.atasanId || undefined,
        tanggalMasuk: form.tanggalMasuk,
        foto: form.foto || undefined,
        status: form.status,
      },
      {
        onSuccess: () => setCreateOpen(false),
        onError: (err: any) =>
          setFormError(err.message || "Gagal membuat pegawai"),
      },
    );
  }

  async function handleUpdate() {
    if (!selectedPegawai) return;
    setFormError("");
    updateMutation.mutate(
      {
        id: selectedPegawai.id,
        nipBps: form.nipBps || undefined,
        namaLengkap: form.namaLengkap,
        nomorHp: form.nomorHp || undefined,
        jabatan: form.jabatan,
        jenisJabatan: form.jenisJabatan,
        golongan: form.golongan,
        eselon: form.eselon || undefined,
        unitKerjaId: form.unitKerjaId || undefined,
        atasanId: form.atasanId || undefined,
        tanggalMasuk: form.tanggalMasuk,
        foto: form.foto || undefined,
        status: form.status,
        role: form.role,
      },
      {
        onSuccess: () => setEditOpen(false),
        onError: (err: any) =>
          setFormError(err.message || "Gagal mengubah pegawai"),
      },
    );
  }

  async function handleDelete() {
    if (!selectedPegawai) return;
    deleteMutation.mutate(selectedPegawai.id, {
      onSuccess: () => setDeleteOpen(false),
    });
  }

  function openToggleActive(pegawai: any) {
    setSelectedPegawai(pegawai);
    setToggleActiveOpen(true);
  }

  async function handleToggleActive() {
    if (!selectedPegawai) return;
    const currentlyActive = selectedPegawai.user?.isActive !== false;
    toggleActiveMutation.mutate(
      { id: selectedPegawai.id, isActive: !currentlyActive },
      { onSuccess: () => setToggleActiveOpen(false) },
    );
  }

  function openResetPassword(pegawai: any) {
    setSelectedPegawai(pegawai);
    setNewPassword("");
    setFormError("");
    setResetPasswordOpen(true);
  }

  function generateResetPassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const specials = "!@#$%&*";
    let pwd = "";
    for (let i = 0; i < 10; i++)
      pwd += chars[Math.floor(Math.random() * chars.length)];
    pwd += specials[Math.floor(Math.random() * specials.length)];
    pwd += String(Math.floor(Math.random() * 10));
    setNewPassword(pwd);
    setFormError("");
  }

  async function handleResetPassword() {
    if (!selectedPegawai) return;
    setFormError("");
    resetPasswordMutation.mutate(
      { id: selectedPegawai.id, newPassword },
      {
        onSuccess: () => setResetPasswordOpen(false),
        onError: (err: any) => setFormError(err.message || "Gagal mereset password"),
      },
    );
  }

  function generatePassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const specials = "!@#$%&*";
    let pwd = "";
    for (let i = 0; i < 10; i++)
      pwd += chars[Math.floor(Math.random() * chars.length)];
    pwd += specials[Math.floor(Math.random() * specials.length)];
    pwd += String(Math.floor(Math.random() * 10));
    handleFormChange("password", pwd);
  }

  return (
    <AppShell title="Pegawai" description="Database pegawai organisasi">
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
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Tambah Pegawai
          </Button>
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
                  pegawaiList.map((pegawai: any) => (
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
                          <p className="text-xs text-navy-400 mt-0.5">
                            {pegawai.user?.email}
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
                                  onClick={() => openEdit(pegawai)}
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
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 opacity-50 hover:opacity-100 hover:bg-red-50"
                                  onClick={() => openDelete(pegawai)}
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

        {/* Create Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Tambah Pegawai Baru</DialogTitle>
              <DialogDescription>
                Buat data pegawai beserta akun pengguna.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {formError && (
                <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label className="text-navy-700 mb-1.5">Email</Label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => handleFormChange("email", e.target.value)}
                    placeholder="email@domain.com"
                    className="rounded-xl border-warm-200"
                  />
                </div>
                <div className="col-span-2">
                  <Label className="text-navy-700 mb-1.5">Password</Label>
                  <div className="flex gap-2">
                    <Input
                      type="text"
                      value={form.password}
                      onChange={(e) =>
                        handleFormChange("password", e.target.value)
                      }
                      placeholder="Min. 8 karakter"
                      className="rounded-xl border-warm-200 flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={generatePassword}
                      className="shrink-0"
                    >
                      Generate
                    </Button>
                  </div>
                </div>
              </div>

              <div className="border-t border-warm-100 pt-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-navy-700 mb-1.5">NIP</Label>
                    <Input
                      value={form.nip}
                      onChange={(e) => handleFormChange("nip", e.target.value)}
                      placeholder="18 digit NIP"
                      maxLength={18}
                      className="rounded-xl border-warm-200"
                    />
                  </div>
                  <div>
                    <Label className="text-navy-700 mb-1.5">NIP BPS (Opsional)</Label>
                    <Input
                      value={form.nipBps}
                      onChange={(e) => handleFormChange("nipBps", e.target.value)}
                      placeholder="9 digit"
                      maxLength={9}
                      className="rounded-xl border-warm-200"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Nama Lengkap</Label>
                  <Input
                    value={form.namaLengkap}
                    onChange={(e) =>
                      handleFormChange("namaLengkap", e.target.value)
                    }
                    placeholder="Nama lengkap pegawai"
                    className="rounded-xl border-warm-200"
                  />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Nomor HP (Opsional)</Label>
                  <Input
                    value={form.nomorHp}
                    onChange={(e) =>
                      handleFormChange("nomorHp", e.target.value)
                    }
                    placeholder="+62812..."
                    className="rounded-xl border-warm-200"
                  />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Jenis Jabatan</Label>
                  <Select
                    value={form.jenisJabatan}
                    onValueChange={(v) => {
                      handleFormChange("jenisJabatan", v);
                      handleFormChange("jabatan", "");
                      handleFormChange("golongan", "");
                    }}
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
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
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-navy-700 mb-1.5">Jabatan</Label>
                    <Select
                      value={form.jabatan}
                      onValueChange={(v) => handleFormChange("jabatan", v)}
                      disabled={!form.jenisJabatan}
                    >
                      <SelectTrigger className="rounded-xl border-warm-200">
                        <SelectValue placeholder="Pilih jabatan" />
                      </SelectTrigger>
                      <SelectContent>
                        {getJabatanOptions(form.jenisJabatan).map((j) => (
                          <SelectItem key={j.value} value={j.value}>
                            {j.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-navy-700 mb-1.5">Golongan</Label>
                    <Select
                      value={form.golongan}
                      onValueChange={(v) => handleFormChange("golongan", v)}
                      disabled={!form.jenisJabatan}
                    >
                      <SelectTrigger className="rounded-xl border-warm-200">
                        <SelectValue placeholder="Pilih golongan" />
                      </SelectTrigger>
                      <SelectContent>
                        {getGolonganOptions(form.jenisJabatan).map((g) => (
                          <SelectItem key={g.value} value={g.value}>
                            {g.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-navy-700 mb-1.5">Eselon (Opsional)</Label>
                    <Input
                      value={form.eselon}
                      onChange={(e) =>
                        handleFormChange("eselon", e.target.value)
                      }
                      placeholder="Contoh: III"
                      className="rounded-xl border-warm-200"
                    />
                  </div>
                  <div>
                    <Label className="text-navy-700 mb-1.5">Tanggal Masuk</Label>
                    <DatePicker
                      date={
                        form.tanggalMasuk
                          ? new Date(form.tanggalMasuk)
                          : undefined
                      }
                      onSelect={(date) =>
                        handleFormChange(
                          "tanggalMasuk",
                          date ? format(date, "yyyy-MM-dd") : "",
                        )
                      }
                      className="rounded-xl border-warm-200"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-navy-700 mb-1.5">Unit Kerja</Label>
                    <Select
                      value={form.unitKerjaId}
                      onValueChange={(v) => handleFormChange("unitKerjaId", v)}
                    >
                      <SelectTrigger className="rounded-xl border-warm-200">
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
                  </div>
                  <div>
                    <Label className="text-navy-700 mb-1.5">Atasan (Opsional)</Label>
                    <Select
                      value={form.atasanId || undefined}
                      onValueChange={(v) => handleFormChange("atasanId", v)}
                    >
                      <SelectTrigger className="rounded-xl border-warm-200">
                        <SelectValue placeholder="Tidak ada atasan" />
                      </SelectTrigger>
                      <SelectContent>
                        {pegawaiList
                          .filter((p: any) => p.status === "AKTIF")
                          .map((p: any) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.namaLengkap} - {p.jabatan}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Role</Label>
                  <Select
                    value={form.role}
                    onValueChange={(v) => handleFormChange("role", v)}
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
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
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setCreateOpen(false)}>
                Batal
              </Button>
              <Button
                onClick={handleCreate}
                disabled={createMutation.isPending}
              >
                {createMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Simpan Pegawai
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Pegawai</DialogTitle>
              <DialogDescription>
                Ubah data pegawai. Email dan password tidak dapat diubah di
                sini.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {formError && (
                <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
                  {formError}
                </p>
              )}
              <div className="bg-warm-50 border border-warm-200 rounded-xl p-4">
                <Label className="text-navy-700 mb-1.5">NIP (Tidak dapat diubah)</Label>
                <p className="text-sm font-mono text-navy-900">{selectedPegawai?.nip}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">NIP BPS (Opsional)</Label>
                  <Input
                    value={form.nipBps}
                    onChange={(e) => handleFormChange("nipBps", e.target.value)}
                    placeholder="9 digit"
                    maxLength={9}
                    className="rounded-xl border-warm-200"
                  />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Nomor HP (Opsional)</Label>
                  <Input
                    value={form.nomorHp}
                    onChange={(e) => handleFormChange("nomorHp", e.target.value)}
                    placeholder="+62812..."
                    className="rounded-xl border-warm-200"
                  />
                </div>
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Nama Lengkap</Label>
                <Input
                  value={form.namaLengkap}
                  onChange={(e) =>
                    handleFormChange("namaLengkap", e.target.value)
                  }
                  placeholder="Nama lengkap pegawai"
                  className="rounded-xl border-warm-200"
                />
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Jenis Jabatan</Label>
                <Select
                  value={form.jenisJabatan}
                  onValueChange={(v) => {
                    handleFormChange("jenisJabatan", v);
                    handleFormChange("jabatan", "");
                    handleFormChange("golongan", "");
                  }}
                >
                  <SelectTrigger className="rounded-xl border-warm-200">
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
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Jabatan</Label>
                  <Select
                    value={form.jabatan}
                    onValueChange={(v) => handleFormChange("jabatan", v)}
                    disabled={!form.jenisJabatan}
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue placeholder="Pilih jabatan" />
                    </SelectTrigger>
                    <SelectContent>
                      {getJabatanOptions(form.jenisJabatan).map((j) => (
                        <SelectItem key={j.value} value={j.value}>
                          {j.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Golongan</Label>
                  <Select
                    value={form.golongan}
                    onValueChange={(v) => handleFormChange("golongan", v)}
                    disabled={!form.jenisJabatan}
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue placeholder="Pilih golongan" />
                    </SelectTrigger>
                    <SelectContent>
                      {getGolonganOptions(form.jenisJabatan).map((g) => (
                        <SelectItem key={g.value} value={g.value}>
                          {g.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Eselon (Opsional)</Label>
                  <Input
                    value={form.eselon}
                    onChange={(e) => handleFormChange("eselon", e.target.value)}
                    placeholder="Contoh: III"
                    className="rounded-xl border-warm-200"
                  />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Tanggal Masuk</Label>
                  <DatePicker
                    date={
                      form.tanggalMasuk
                        ? new Date(form.tanggalMasuk)
                        : undefined
                    }
                    onSelect={(date) =>
                      handleFormChange(
                        "tanggalMasuk",
                        date ? format(date, "yyyy-MM-dd") : "",
                      )
                    }
                    className="rounded-xl border-warm-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Unit Kerja</Label>
                  <Select
                    value={form.unitKerjaId}
                    onValueChange={(v) => handleFormChange("unitKerjaId", v)}
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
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
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Atasan (Opsional)</Label>
                  <Select
                    value={form.atasanId || undefined}
                    onValueChange={(v) => handleFormChange("atasanId", v)}
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
                      <SelectValue placeholder="Tidak ada atasan" />
                    </SelectTrigger>
                    <SelectContent>
                      {pegawaiList
                        .filter((p: any) => p.status === "AKTIF" && p.id !== selectedPegawai?.id)
                        .map((p: any) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.namaLengkap} - {p.jabatan}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Role</Label>
                  <Select
                    value={form.role}
                    onValueChange={(v) => handleFormChange("role", v)}
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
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
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(v) => handleFormChange("status", v)}
                  >
                    <SelectTrigger className="rounded-xl border-warm-200">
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
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setEditOpen(false)}>
                Batal
              </Button>
              <Button
                onClick={handleUpdate}
                disabled={updateMutation.isPending}
              >
                {updateMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className="sm:max-w-sm rounded-2xl">
            <DialogHeader>
              <DialogTitle>Hapus Pegawai</DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin menghapus{" "}
                <span className="font-semibold text-navy-900">
                  {selectedPegawai?.namaLengkap}
                </span>
                ? Akun pengguna akan dinonaktifkan.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Hapus
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Toggle Active Dialog */}
        <Dialog open={toggleActiveOpen} onOpenChange={setToggleActiveOpen}>
          <DialogContent className="sm:max-w-sm rounded-2xl">
            <DialogHeader>
              <DialogTitle>
                {selectedPegawai?.user?.isActive !== false ? "Nonaktifkan" : "Aktifkan"} Akun
              </DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin{" "}
                {selectedPegawai?.user?.isActive !== false ? "menonaktifkan" : "mengaktifkan"}{" "}
                akun{" "}
                <span className="font-semibold text-navy-900">
                  {selectedPegawai?.namaLengkap}
                </span>
                ?
                {selectedPegawai?.user?.isActive !== false &&
                  " Pegawai tidak akan bisa login setelah dinonaktifkan."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setToggleActiveOpen(false)}>
                Batal
              </Button>
              <Button
                variant={selectedPegawai?.user?.isActive !== false ? "destructive" : "default"}
                onClick={handleToggleActive}
                disabled={toggleActiveMutation.isPending}
              >
                {toggleActiveMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {selectedPegawai?.user?.isActive !== false ? "Nonaktifkan" : "Aktifkan"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Reset Password Dialog */}
        <Dialog open={resetPasswordOpen} onOpenChange={setResetPasswordOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle>Reset Password</DialogTitle>
              <DialogDescription>
                Reset password untuk{" "}
                <span className="font-semibold text-navy-900">
                  {selectedPegawai?.namaLengkap}
                </span>
                . Masukkan password baru atau generate otomatis.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {formError && (
                <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
                  {formError}
                </p>
              )}
              <div>
                <Label className="text-navy-700 mb-1.5">Password Baru</Label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setFormError("");
                    }}
                    placeholder="Min. 8 karakter"
                    className="rounded-xl border-warm-200 flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={generateResetPassword}
                    className="shrink-0"
                  >
                    Generate
                  </Button>
                </div>
                <p className="text-xs text-navy-400 mt-1">
                  Huruf besar, huruf kecil, angka, dan karakter spesial
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setResetPasswordOpen(false)}>
                Batal
              </Button>
              <Button
                onClick={handleResetPassword}
                disabled={resetPasswordMutation.isPending || !newPassword}
              >
                {resetPasswordMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Reset Password
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
