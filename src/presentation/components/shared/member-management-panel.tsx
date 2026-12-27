"use client";


/**
 * Modul: Komponen: member-management-panel.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState, useMemo } from "react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Checkbox } from "@/presentation/components/registry-ui/checkbox";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/presentation/components/registry-ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/registry-ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/presentation/components/registry-ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { AvatarInitials } from "./avatar-initials";
import { EmptyState } from "./empty-state";
import {
  Search,
  UserPlus,
  MoreVertical,
  Trash2,
  Crown,
  User,
  Users2,
  Filter,
  X,
  ArrowUpDown,
  UserMinus,
  Shield,
  Loader2,
  Database,
  UserCog,
  History,
  AlertCircle,
  CalendarClock,
  CircleOff,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { FADE_IN } from "@/presentation/components/shared/motion";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { useAnggotaTimRiwayat } from "@/presentation/hooks/use-tim";

/** Asal keanggotaan (issue #52): sumber tidak boleh disampaikan lewat warna saja. */
type SumberKeanggotaan = "MANUAL" | "KIPAPP";

interface AnggotaDetail {
  id: string;
  isKetua: boolean;
  createdAt: string;
  tanggalMulai?: string;
  tanggalSelesai?: string | null;
  sumber?: SumberKeanggotaan;
  /** Status lapangan keanggotaan (issue #54). */
  status?: StatusKeanggotaan;
  catatan?: string | null;
  pegawai: {
    id: string;
    nip: string;
    namaLengkap: string;
    jabatan: string;
  };
}

interface MemberManagementPanelProps {
  timId: string;
  timName: string;
  members: AnggotaDetail[];
  isLoading?: boolean;
  /** True jika daftar anggota aktif gagal dimuat. */
  isError?: boolean;
  readOnly?: boolean;
  onAddMember: () => void;
  onRemoveMember: (anggotaId: string) => void;
  onBulkRemove?: (anggotaIds: string[]) => Promise<void>;
  onToggleRole?: (anggotaId: string, isKetua: boolean) => Promise<void>;
  /** Buka dialog ubah status lapangan + catatan (issue #54). */
  onChangeStatus?: (anggotaId: string) => void;
}

/**
 * Label sumber keanggotaan (issue #52): ikon + teks, bukan warna saja, agar
 * tetap jelas bagi yang tidak membedakan warna (buta warna, mode kontras).
 */
function SumberBadge({ sumber }: { sumber?: SumberKeanggotaan }) {
  const isKipapp = sumber === "KIPAPP";
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full text-[11px] font-medium gap-1",
        isKipapp
          ? "bg-info-bg text-info border-info/30"
          : "bg-muted text-content-secondary border-border"
      )}
    >
      {isKipapp ? (
        <Database className="h-3 w-3" />
      ) : (
        <UserCog className="h-3 w-3" />
      )}
      {isKipapp ? "KIPAPP" : "Manual"}
    </Badge>
  );
}

function formatTanggal(value?: string | null) {
  if (!value) return "—";
  return format(new Date(value), "dd MMM yyyy", { locale: idLocale });
}

/** Status lapangan keanggotaan (issue #54). */
type StatusKeanggotaan = "SESUAI" | "TIDAK_AKTIF";

/**
 * Label status lapangan (issue #54): ikon + teks, bukan warna saja — sama
 * dengan konvensi SumberBadge agar TIDAK_AKTIF tetap jelas bagi yang tidak
 * membedakan warna.
 */
function StatusLapanganBadge({ status }: { status?: StatusKeanggotaan }) {
  const isTidakAktif = status === "TIDAK_AKTIF";
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full text-[11px] font-medium gap-1",
        isTidakAktif
          ? "bg-warning-bg text-content-accent border-warning/30"
          : "bg-success-bg text-content-primary border-success/30"
      )}
    >
      {isTidakAktif ? (
        <CircleOff className="h-3 w-3" />
      ) : (
        <CheckCircle2 className="h-3 w-3 text-success" />
      )}
      {isTidakAktif ? "Tidak Aktif" : "Sesuai"}
    </Badge>
  );
}

type SortField = "name" | "nip" | "role" | "date";
type SortOrder = "asc" | "desc";
type RoleFilter = "all" | "ketua" | "anggota";

/** Komponen: MemberManagementPanel. */
export function MemberManagementPanel({
  timId,
  timName,
  members,
  isLoading = false,
  isError = false,
  readOnly = false,
  onAddMember,
  onRemoveMember,
  onBulkRemove,
  onToggleRole,
  onChangeStatus,
}: MemberManagementPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  // Toggle Aktif/Riwayat (issue #52) — riwayat hanya di-fetch saat tabnya dibuka.
  const [activeTab, setActiveTab] = useState<"aktif" | "riwayat">("aktif");
  const riwayatRes = useAnggotaTimRiwayat(timId, { enabled: activeTab === "riwayat" });
  const riwayatList = riwayatRes.data?.data ?? [];

  // Statistics
  const stats = useMemo(() => {
    const total = members.length;
    const ketua = members.filter((m) => m.isKetua).length;
    const anggota = total - ketua;
    return { total, ketua, anggota };
  }, [members]);

  // Filter and sort members
  const filteredMembers = useMemo(() => {
    let result = [...members];

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (m) =>
          m.pegawai.namaLengkap.toLowerCase().includes(query) ||
          m.pegawai.nip.toLowerCase().includes(query) ||
          m.pegawai.jabatan.toLowerCase().includes(query)
      );
    }

    // Apply role filter
    if (roleFilter === "ketua") {
      result = result.filter((m) => m.isKetua);
    } else if (roleFilter === "anggota") {
      result = result.filter((m) => !m.isKetua);
    }

    // Apply sorting
    result.sort((a, b) => {
      let compareResult = 0;

      switch (sortField) {
        case "name":
          compareResult = a.pegawai.namaLengkap.localeCompare(
            b.pegawai.namaLengkap
          );
          break;
        case "nip":
          compareResult = a.pegawai.nip.localeCompare(b.pegawai.nip);
          break;
        case "role":
          compareResult = Number(b.isKetua) - Number(a.isKetua);
          break;
        case "date": {
          // Kolom "Mulai" menampilkan tanggalMulai ?? createdAt; urutan
          // harus mengikuti nilai yang terlihat, bukan createdAt mentah
          // (zona waktu unit vs UTC bisa beda hari). createdAt hanya
          // pemecah seri agar baris dengan tanggal kalender sama tetap
          // deterministik.
          const aShown = new Date(a.tanggalMulai ?? a.createdAt).getTime();
          const bShown = new Date(b.tanggalMulai ?? b.createdAt).getTime();
          compareResult = aShown - bShown;
          if (compareResult === 0) {
            compareResult =
              new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          }
          break;
        }
      }

      return sortOrder === "asc" ? compareResult : -compareResult;
    });

    return result;
  }, [members, searchQuery, roleFilter, sortField, sortOrder]);

  // Selection handlers
  const toggleSelectAll = () => {
    if (selectedIds.size === filteredMembers.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredMembers.map((m) => m.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  // Bulk actions
  const handleBulkRemove = async () => {
    if (!onBulkRemove || selectedIds.size === 0) return;
    setBulkActionLoading(true);
    try {
      await onBulkRemove(Array.from(selectedIds));
      setSelectedIds(new Set());
    } catch (error) {
      // Error handled by parent
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Toggle sort
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="h-3.5 w-3.5" />;
    return sortOrder === "asc" ? "↑" : "↓";
  };

  if (isLoading) {
    return (
      <div className="border border-border rounded-xl bg-card">
        <div className="p-8 flex flex-col items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">Memuat anggota tim...</p>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="border border-border rounded-xl bg-card">
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat anggota tim"
          description="Terjadi kesalahan saat memuat daftar anggota. Coba lagi beberapa saat."
        />
      </div>
    );
  }

  return (
    <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "aktif" | "riwayat")}>
      {/* Tab nonaktif registry (muted-foreground di atas bg-muted) gagal kontras 4.5:1. */}
      <TabsList className="mb-4 text-content-secondary">
        <TabsTrigger value="aktif" className="gap-1.5">
          <Users2 className="h-3.5 w-3.5" />
          Anggota Aktif
        </TabsTrigger>
        <TabsTrigger value="riwayat" className="gap-1.5">
          <History className="h-3.5 w-3.5" />
          Riwayat
        </TabsTrigger>
      </TabsList>

      <TabsContent value="aktif" className="mt-0">
      <div className="border border-border rounded-xl bg-card overflow-hidden">
      {/* Header Section */}
      <div className="px-6 py-4 border-b border-border-subtle bg-muted/50">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Users2 className="h-5 w-5 text-content-secondary" />
              Anggota Tim
            </h3>
            <p className="text-sm text-content-secondary mt-0.5">
              {readOnly ? "Daftar anggota" : "Kelola anggota dan role"} untuk tim {timName}
            </p>
          </div>
          {!readOnly && (
            <Button onClick={onAddMember} className="gap-2 w-full sm:w-auto">
              <UserPlus className="h-4 w-4" />
              Tambah Anggota
            </Button>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-card rounded-lg p-3 border border-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Total Anggota</p>
                <p className="text-2xl font-bold text-foreground">{stats.total}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                <Users2 className="h-5 w-5 text-content-secondary" />
              </div>
            </div>
          </div>
          <div className="bg-card rounded-lg p-3 border border-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Ketua Tim</p>
                <p className="text-2xl font-bold text-content-accent">{stats.ketua}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-warning-bg flex items-center justify-center">
                <Crown className="h-5 w-5 text-content-accent" />
              </div>
            </div>
          </div>
          <div className="bg-card rounded-lg p-3 border border-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Anggota</p>
                <p className="text-2xl font-bold text-info">{stats.anggota}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-info-bg flex items-center justify-center">
                <User className="h-5 w-5 text-info" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="px-6 py-4 border-b border-border-subtle space-y-3">
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari nama, NIP, atau jabatan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 rounded-lg border-border"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-content-secondary transition-colors duration-fast ease-out"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Role Filter */}
          <Select value={roleFilter} onValueChange={(v) => setRoleFilter(v as RoleFilter)}>
            <SelectTrigger aria-label="Filter role anggota" className="w-[180px] rounded-lg border-border">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Role</SelectItem>
              <SelectItem value="ketua">Ketua Tim</SelectItem>
              <SelectItem value="anggota">Anggota</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Selection Actions */}
        {selectedIds.size > 0 && (
          <div className="bg-accent/10 border border-accent/40 rounded-lg p-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Badge variant="secondary" className="bg-accent text-accent-foreground">
                {selectedIds.size} dipilih
              </Badge>
              <button
                onClick={clearSelection}
                className="text-xs text-content-primary underline-offset-2 hover:underline font-medium"
              >
                Bersihkan
              </button>
            </div>
            <div className="flex items-center gap-2">
              {onBulkRemove && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleBulkRemove}
                  disabled={bulkActionLoading}
                >
                  {bulkActionLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <UserMinus className="h-4 w-4 mr-2" />
                  )}
                  Keluarkan ({selectedIds.size})
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Members Table */}
      {filteredMembers.length === 0 ? (
        <div className="p-12 text-center">
          {searchQuery || roleFilter !== "all" ? (
            <>
              <Search className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm font-medium text-content-secondary mb-1">
                Tidak Ditemukan
              </p>
              <p className="text-xs text-muted-foreground mb-4">
                Tidak ada anggota yang cocok dengan filter
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setRoleFilter("all");
                }}
              >
                Reset Filter
              </Button>
            </>
          ) : (
            <>
              <Users2 className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm font-medium text-content-secondary mb-1">
                Belum Ada Anggota
              </p>
              {!readOnly && (
                <>
                <p className="text-xs text-muted-foreground mb-4">
                  Tambahkan anggota pertama untuk memulai
                </p>
                <Button variant="outline" size="sm" onClick={onAddMember}>
                  <UserPlus className="h-4 w-4 mr-2" />
                  Tambah Anggota
                </Button>
                </>
              )}
            </>
          )}
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-muted hover:bg-muted">
              <TableHead className="w-12">
                <Checkbox
                  aria-label="Pilih semua anggota"
                  checked={selectedIds.size === filteredMembers.length}
                  onCheckedChange={toggleSelectAll}
                />
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                <button
                  onClick={() => handleSort("name")}
                  className="flex items-center gap-2 hover:text-foreground transition-colors duration-fast ease-out"
                >
                  Anggota
                  {getSortIcon("name")}
                </button>
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                <button
                  onClick={() => handleSort("nip")}
                  className="flex items-center gap-2 hover:text-foreground transition-colors duration-fast ease-out"
                >
                  NIP
                  {getSortIcon("nip")}
                </button>
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                Jabatan
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                Sumber
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                Status Lapangan
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                <button
                  onClick={() => handleSort("role")}
                  className="flex items-center gap-2 hover:text-foreground transition-colors duration-fast ease-out"
                >
                  Role
                  {getSortIcon("role")}
                </button>
              </TableHead>
              <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                <button
                  onClick={() => handleSort("date")}
                  className="flex items-center gap-2 hover:text-foreground transition-colors duration-fast ease-out"
                >
                  Mulai
                  {getSortIcon("date")}
                </button>
              </TableHead>
              <TableHead className="w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredMembers.map((member) => (
              <TableRow
                key={member.id}
                className={cn(
                  "hover:bg-muted/50 transition-colors duration-fast ease-out",
                  // Baris baru (anggota ditambahkan / hasil cari) memudar masuk; tanpa geser di dalam tabel.
                  FADE_IN,
                  selectedIds.has(member.id) && "bg-accent/10"
                )}
              >
                <TableCell>
                  <Checkbox
                    aria-label={`Pilih ${member.pegawai.namaLengkap}`}
                    checked={selectedIds.has(member.id)}
                    onCheckedChange={() => toggleSelect(member.id)}
                  />
                </TableCell>
                <TableCell className="py-3">
                  <div className="flex items-center gap-3">
                    <AvatarInitials
                      name={member.pegawai.namaLengkap}
                      size="md"
                    />
                    <span className="font-medium text-foreground">
                      {member.pegawai.namaLengkap}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="py-3 text-content-secondary font-mono text-xs">
                  {member.pegawai.nip}
                </TableCell>
                <TableCell className="py-3 text-content-secondary">
                  {member.pegawai.jabatan}
                </TableCell>
                <TableCell className="py-3">
                  <SumberBadge sumber={member.sumber} />
                </TableCell>
                <TableCell className="py-3">
                  <StatusLapanganBadge status={member.status} />
                </TableCell>
                <TableCell className="py-3">
                  <Badge
                    variant="outline"
                    className={cn(
                      "rounded-full text-[11px] font-medium",
                      member.isKetua
                        ? "bg-warning-bg text-content-accent border-warning/30"
                        : "bg-muted text-content-secondary border-border"
                    )}
                  >
                    {member.isKetua ? (
                      <>
                        <Crown className="h-3 w-3 mr-1" />
                        Ketua
                      </>
                    ) : (
                      <>
                        <User className="h-3 w-3 mr-1" />
                        Anggota
                      </>
                    )}
                  </Badge>
                </TableCell>
                <TableCell className="py-3 text-xs text-muted-foreground">
                  {formatTanggal(member.tanggalMulai ?? member.createdAt)}
                </TableCell>
                <TableCell className="py-3">
                  {!readOnly && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-content-secondary"
                          aria-label="Menu anggota"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        {onChangeStatus && (
                          <DropdownMenuItem onClick={() => onChangeStatus(member.id)}>
                            {member.status === "TIDAK_AKTIF" ? (
                              <>
                                <CheckCircle2 className="h-4 w-4 mr-2" />
                                Tandai Sesuai
                              </>
                            ) : (
                              <>
                                <CircleOff className="h-4 w-4 mr-2" />
                                Ubah Status Lapangan
                              </>
                            )}
                          </DropdownMenuItem>
                        )}
                        {onToggleRole && (
                          <>
                            <DropdownMenuItem
                              onClick={() =>
                                onToggleRole(member.id, !member.isKetua)
                              }
                            >
                              {member.isKetua ? (
                                <>
                                  <User className="h-4 w-4 mr-2" />
                                  Jadikan Anggota
                                </>
                              ) : (
                                <>
                                  <Crown className="h-4 w-4 mr-2" />
                                  Jadikan Ketua
                                </>
                              )}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                          </>
                        )}
                        <DropdownMenuItem
                          onClick={() => onRemoveMember(member.id)}
                          className="text-feedback-danger focus:text-feedback-danger focus:bg-feedback-danger-bg"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Keluarkan dari Tim
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {/* Footer Info */}
      {filteredMembers.length > 0 && (
        <div className="px-6 py-3 border-t border-border-subtle bg-muted/30">
          <p className="text-xs text-muted-foreground">
            Menampilkan {filteredMembers.length} dari {members.length} anggota
            {(searchQuery || roleFilter !== "all") && " (terfilter)"}
          </p>
        </div>
      )}
      </div>
      </TabsContent>

      <TabsContent value="riwayat" className="mt-0">
        <div className="border border-border rounded-xl bg-card overflow-hidden">
          <div className="px-6 py-4 border-b border-border-subtle bg-muted/50">
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <History className="h-5 w-5 text-content-secondary" />
              Riwayat Anggota
            </h3>
            <p className="text-sm text-content-secondary mt-0.5">
              Anggota yang sudah keluar dari tim {timName}, beserta tanggal mulai dan selesai.
            </p>
          </div>

          {riwayatRes.isLoading ? (
            <div className="p-8 flex flex-col items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-3" />
              <p className="text-sm text-muted-foreground">Memuat riwayat anggota...</p>
            </div>
          ) : riwayatRes.isError ? (
            <EmptyState
              icon={AlertCircle}
              title="Gagal memuat riwayat"
              description="Terjadi kesalahan saat memuat riwayat anggota. Coba lagi beberapa saat."
            />
          ) : riwayatList.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="Belum ada riwayat"
              description="Anggota yang keluar dari tim ini akan tercatat di sini beserta tanggal mulai dan selesai."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted hover:bg-muted">
                  <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                    Anggota
                  </TableHead>
                  <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                    NIP
                  </TableHead>
                  <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                    Jabatan
                  </TableHead>
                  <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                    Sumber
                  </TableHead>
                  <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                    Status Lapangan
                  </TableHead>
                  <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                    Mulai
                  </TableHead>
                  <TableHead className="text-content-secondary text-xs uppercase tracking-wider font-medium">
                    Selesai
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {riwayatList.map((member) => (
                  <TableRow key={member.id} className="hover:bg-muted/50 transition-colors">
                    <TableCell className="py-3">
                      <div className="flex items-center gap-3">
                        <AvatarInitials
                          name={member.pegawai?.namaLengkap ?? "—"}
                          size="md"
                        />
                        <span className="font-medium text-foreground">
                          {member.pegawai?.namaLengkap ?? "—"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 text-content-secondary font-mono text-xs">
                      {member.pegawai?.nip ?? "—"}
                    </TableCell>
                    <TableCell className="py-3 text-content-secondary">
                      {member.pegawai?.jabatan ?? "—"}
                    </TableCell>
                    <TableCell className="py-3">
                      <SumberBadge sumber={member.sumber} />
                    </TableCell>
                    <TableCell className="py-3">
                      <StatusLapanganBadge status={member.status} />
                    </TableCell>
                    <TableCell className="py-3 text-xs text-muted-foreground">
                      {formatTanggal(member.tanggalMulai)}
                    </TableCell>
                    <TableCell className="py-3 text-xs text-muted-foreground">
                      {formatTanggal(member.tanggalSelesai)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </TabsContent>
    </Tabs>
  );
}
