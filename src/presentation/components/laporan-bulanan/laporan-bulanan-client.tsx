"use client";

/**
 * Modul: Komponen Klien: /laporan-bulanan
 * Tanggung jawab: Interaksi daftar laporan bulanan — filter tahun/bulan via
 * searchParams URL + dialog generate/delete; data awal diresolve Server
 * Component (migrasi 016 Task 7).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  FileText,
  Plus,
  Trash2,
  RefreshCw,
  Loader2,
  Calendar,
} from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Badge } from "@/presentation/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { Label } from "@/presentation/components/ui/label";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import {
  useGenerateLaporanBulanan,
  useDeleteLaporanBulanan,
  type LaporanBulananDTO,
} from "@/presentation/hooks/use-laporan-bulanan";
import { useTimList } from "@/presentation/hooks/use-tim";

const BULAN_NAMES = [
  "", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const currentYear = new Date().getFullYear();
const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

function ScopeLabel({ scope }: { scope: "TIM" | "PEGAWAI" }) {
  return (
    <Badge variant={scope === "TIM" ? "default" : "secondary"}>
      {scope === "TIM" ? "Tim" : "Pegawai"}
    </Badge>
  );
}

/** URL /laporan-bulanan dengan filter sebagai searchParams.
 *  Tanpa ?tahun = tahun berjalan (default UI); ?tahun=all = semua tahun. */
function buildLaporanUrl(tahun: number | undefined, bulan: number | undefined) {
  const params = new URLSearchParams();
  if (tahun === undefined) {
    params.set("tahun", "all");
  } else if (tahun !== currentYear) {
    params.set("tahun", String(tahun));
  }
  if (bulan) params.set("bulan", String(bulan));
  const qs = params.toString();
  return qs ? `/laporan-bulanan?${qs}` : "/laporan-bulanan";
}

export interface LaporanBulananClientProps {
  items: LaporanBulananDTO[];
  /** undefined = semua tahun (paritas filter "Semua"). */
  tahun?: number;
  bulan?: number;
  /** Pegawai login — default target scope PEGAWAI saat generate. */
  pegawaiId?: string;
}

export function LaporanBulananClient({
  items,
  tahun,
  bulan,
  pegawaiId,
}: LaporanBulananClientProps) {
  const router = useRouter();
  const [generateOpen, setGenerateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LaporanBulananDTO | null>(null);

  const generateMutation = useGenerateLaporanBulanan();
  const deleteMutation = useDeleteLaporanBulanan();

  // Form state untuk generate dialog
  const [genScope, setGenScope] = useState<"TIM" | "PEGAWAI">("TIM");
  const [genTimId, setGenTimId] = useState<string>("");
  const [genPegawaiId, setGenPegawaiId] = useState<string>("");
  const [genTahun, setGenTahun] = useState<number>(currentYear);
  const [genBulan, setGenBulan] = useState<number>(new Date().getMonth() + 1);

  // Dropdown tim untuk dialog generate — data pendukung mutasi, tetap klien.
  const { data: timData } = useTimList({});

  function changeFilterTahun(v: string) {
    router.push(buildLaporanUrl(v ? Number(v) : undefined, bulan));
  }

  function changeFilterBulan(v: string) {
    router.push(buildLaporanUrl(tahun, v ? Number(v) : undefined));
  }

  async function handleGenerate() {
    await generateMutation.mutateAsync({
      scope: genScope,
      timId: genScope === "TIM" ? genTimId || null : null,
      pegawaiId: genScope === "PEGAWAI" ? (genPegawaiId || pegawaiId || null) : null,
      tahun: genTahun,
      bulan: genBulan,
    });
    setGenerateOpen(false);
    router.refresh();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await deleteMutation.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Laporan Bulanan</h1>
          <p className="text-sm text-gray-500 mt-1">
            Snapshot kinerja bulanan per Tim atau Pegawai
          </p>
        </div>
        <Button onClick={() => setGenerateOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Generate Laporan
        </Button>
      </div>

      {/* Filter */}
      <div className="flex gap-4 flex-wrap">
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-gray-600">Tahun</Label>
          <Select
            value={String(tahun ?? "")}
            onValueChange={changeFilterTahun}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Semua" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Semua</SelectItem>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-gray-600">Bulan</Label>
          <Select
            value={String(bulan ?? "")}
            onValueChange={changeFilterBulan}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Semua" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Semua</SelectItem>
              {BULAN_NAMES.slice(1).map((nama, i) => (
                <SelectItem key={i + 1} value={String(i + 1)}>
                  {nama}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Daftar laporan */}
      {items.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Belum ada laporan"
          description="Klik tombol Generate Laporan untuk membuat laporan bulanan baru."
        />
      ) : (
        <div className="grid gap-4">
          {items.map((laporan) => (
            <Card key={laporan.id} className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <ScopeLabel scope={laporan.scope} />
                    <span className="text-xs text-gray-500 flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {BULAN_NAMES[laporan.bulan]} {laporan.tahun}
                    </span>
                  </div>
                  <h3 className="font-medium text-gray-900 truncate">{laporan.judul}</h3>
                  <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
                    <span>
                      <span className="font-medium text-green-600">{laporan.aktivitasSelesai}</span>
                      /{laporan.totalAktivitas} aktivitas selesai
                    </span>
                    <span className="font-medium">{laporan.persenPenyelesaian.toFixed(0)}%</span>
                    {laporan.totalProyek > 0 && (
                      <span>{laporan.totalProyek} proyek</span>
                    )}
                  </div>
                  {/* Progress bar */}
                  <div className="mt-2 h-1.5 w-full max-w-xs bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-500 rounded-full transition-all"
                      style={{ width: `${Math.min(laporan.persenPenyelesaian, 100)}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link href={`/laporan-bulanan/${laporan.id}`}>
                    <Button variant="outline" size="sm">
                      <FileText className="h-4 w-4 mr-1" />
                      Detail
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-500 hover:text-red-600"
                    onClick={() => setDeleteTarget(laporan)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Generate Dialog */}
      <Dialog open={generateOpen} onOpenChange={setGenerateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Laporan Bulanan</DialogTitle>
            <DialogDescription>
              Pilih scope, target, dan periode laporan yang ingin di-generate.
              Jika laporan sudah ada untuk periode yang sama, snapshot akan diperbarui.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Scope</Label>
              <Select value={genScope} onValueChange={(v) => setGenScope(v as "TIM" | "PEGAWAI")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TIM">Tim</SelectItem>
                  <SelectItem value="PEGAWAI">Pegawai (Saya)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {genScope === "TIM" && (
              <div>
                <Label>Tim</Label>
                <Select value={genTimId} onValueChange={setGenTimId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih tim..." />
                  </SelectTrigger>
                  <SelectContent>
                    {timData?.data?.map((tim) => (
                      <SelectItem key={tim.id} value={tim.id}>
                        {tim.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tahun</Label>
                <Select value={String(genTahun)} onValueChange={(v) => setGenTahun(Number(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((y) => (
                      <SelectItem key={y} value={String(y)}>
                        {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Bulan</Label>
                <Select value={String(genBulan)} onValueChange={(v) => setGenBulan(Number(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BULAN_NAMES.slice(1).map((nama, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>
                        {nama}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenerateOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={generateMutation.isPending || (genScope === "TIM" && !genTimId)}
            >
              {generateMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus Laporan</DialogTitle>
            <DialogDescription>
              Yakin ingin menghapus laporan <strong>{deleteTarget?.judul}</strong>?
              Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={handleDelete}
            >
              {deleteMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
