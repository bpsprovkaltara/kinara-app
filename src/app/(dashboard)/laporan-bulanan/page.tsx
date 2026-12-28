"use client";

/**
 * Modul: Halaman: /laporan-bulanan
 * Tanggung jawab: Daftar laporan bulanan + dialog generate manual.
 *   Mendukung filter per scope, tim/pegawai, bulan, dan tahun.
 */

import { useState } from "react";
import {
  FileText,
  Plus,
  Trash2,
  RefreshCw,
  Loader2,
  Calendar,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { isAuditor } from "@/application/policies/role-policy";
import { Button } from "@/presentation/components/registry-ui/button";
import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import { Card } from "@/presentation/components/registry-ui/card";
import { Badge } from "@/presentation/components/registry-ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/registry-ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { Label } from "@/presentation/components/registry-ui/label";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import {
  useLaporanBulananList,
  useGenerateLaporanBulanan,
  useDeleteLaporanBulanan,
  type LaporanBulananDTO,
} from "@/presentation/hooks/use-laporan-bulanan";
import { useTimList } from "@/presentation/hooks/use-tim";
import Link from "next/link";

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

/** Halaman daftar laporan bulanan. */
export default function LaporanBulananPage() {
  const { data: session, status: sessionStatus } = useSession();
  const readOnly = sessionStatus === "loading" || isAuditor(session);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LaporanBulananDTO | null>(null);

  // Filter state
  const [filterTahun, setFilterTahun] = useState<number | undefined>(currentYear);
  const [filterBulan, setFilterBulan] = useState<number | undefined>(undefined);

  const { data, isLoading } = useLaporanBulananList({
    tahun: filterTahun,
    bulan: filterBulan,
  });

  const { mutate: generate, isPending: isGenerating } = useGenerateLaporanBulanan();
  const { mutateAsync: hapus, isPending: isDeleting } = useDeleteLaporanBulanan();

  // Form state untuk generate dialog
  const [genScope, setGenScope] = useState<"TIM" | "PEGAWAI">("TIM");
  const [genTimId, setGenTimId] = useState<string>("");
  const [genPegawaiId, setGenPegawaiId] = useState<string>("");
  const [genTahun, setGenTahun] = useState<number>(currentYear);
  const [genBulan, setGenBulan] = useState<number>(new Date().getMonth() + 1);

  // Ambil daftar tim untuk dropdown
  const { data: timData } = useTimList({});

  const pegawaiId = session?.user?.pegawai?.id;

  function handleGenerate() {
    generate(
      {
        scope: genScope,
        timId: genScope === "TIM" ? genTimId || null : null,
        pegawaiId: genScope === "PEGAWAI" ? (genPegawaiId || pegawaiId || null) : null,
        tahun: genTahun,
        bulan: genBulan,
      },
      {
        onSuccess: () => setGenerateOpen(false),
      },
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-content-primary">Laporan Bulanan</h1>
          <p className="text-sm text-content-secondary mt-1">
            Snapshot kinerja bulanan per Tim atau Pegawai
          </p>
        </div>
        {!readOnly && (
          <Button onClick={() => setGenerateOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Generate Laporan
          </Button>
        )}
      </div>

      {/* Filter */}
      <div className="flex gap-4 flex-wrap">
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-content-secondary">Tahun</Label>
          <Select
            value={filterTahun === undefined ? "all" : String(filterTahun)}
            onValueChange={(v) => setFilterTahun(v === "all" ? undefined : Number(v))}
          >
            <SelectTrigger aria-label="Filter tahun" className="w-32">
              <SelectValue placeholder="Semua" />
            </SelectTrigger>
            <SelectContent>
              {/* Radix melarang value kosong; "all" = tanpa filter */}
              <SelectItem value="all">Semua</SelectItem>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-content-secondary">Bulan</Label>
          <Select
            value={filterBulan === undefined ? "all" : String(filterBulan)}
            onValueChange={(v) => setFilterBulan(v === "all" ? undefined : Number(v))}
          >
            <SelectTrigger aria-label="Filter bulan" className="w-40">
              <SelectValue placeholder="Semua" />
            </SelectTrigger>
            <SelectContent>
              {/* Radix melarang value kosong; "all" = tanpa filter */}
              <SelectItem value="all">Semua</SelectItem>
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
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-content-secondary" />
        </div>
      ) : !data?.data || data.data.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Belum ada laporan"
          description="Klik tombol Generate Laporan untuk membuat laporan bulanan baru."
        />
      ) : (
        <Card variant="surface" className="divide-y divide-border-subtle overflow-hidden">
          {data.data.map((laporan) => (
            <div key={laporan.id} className="px-4 py-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <ScopeLabel scope={laporan.scope} />
                    <span className="text-xs text-content-secondary flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {BULAN_NAMES[laporan.bulan]} {laporan.tahun}
                    </span>
                  </div>
                  <h3 className="font-medium text-content-primary [overflow-wrap:anywhere]">{laporan.judul}</h3>
                  <div className="flex items-center gap-4 mt-2 text-sm text-content-secondary">
                    <span>
                      <span className="font-medium text-content-primary">{laporan.aktivitasSelesai}</span>
                      /{laporan.totalAktivitas} aktivitas selesai
                    </span>
                    <span className="font-medium">{laporan.persenPenyelesaian.toFixed(0)}%</span>
                    {laporan.totalProyek > 0 && (
                      <span>{laporan.totalProyek} proyek</span>
                    )}
                  </div>
                  {/* Progress bar */}
                  <div className="mt-2 h-1.5 w-full max-w-xs bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-feedback-success rounded-full transition-[width] duration-slow ease-out"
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
                  {!readOnly && <Button
                    variant="ghost"
                    aria-label="Hapus laporan"
                    size="sm"
                    className="text-feedback-danger hover:text-feedback-danger"
                    onClick={() => setDeleteTarget(laporan)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>}
                </div>
              </div>
            </div>
          ))}
        </Card>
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
                <SelectTrigger aria-label="Scope">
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
                  <SelectTrigger aria-label="Tim">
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
                  <SelectTrigger aria-label="Tahun">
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
                  <SelectTrigger aria-label="Bulan">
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
              disabled={isGenerating || (genScope === "TIM" && !genTimId)}
            >
              {isGenerating ? (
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
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Hapus Laporan"
        description={
          <>
            Yakin ingin menghapus laporan <strong>{deleteTarget?.judul}</strong>?
            Tindakan ini tidak dapat dibatalkan.
          </>
        }
        confirmLabel="Hapus"
        busyLabel="Menghapus…"
        variant="destructive"
        showReason={false}
        busy={isDeleting}
        onConfirm={async () => {
          if (!deleteTarget) return false;
          // Galat ditampilkan lewat toast hook; false menahan dialog tetap terbuka.
          try {
            await hapus(deleteTarget.id);
          } catch {
            return false;
          }
          setDeleteTarget(null);
          return true;
        }}
      />
    </div>
  );
}
