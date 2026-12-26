"use client";


/**
 * Modul: Komponen: task-penugasan-panel.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
  CalendarRange,
  Check,
  Loader2,
  Play,
  Plus,
  Send,
  X,
} from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/registry-ui/dialog";
import { useTimList } from "@/presentation/hooks/use-tim";
import { useActivePeriode } from "@/presentation/hooks/use-periode";
import {
  useCloseSiklus,
  useCreateSiklus,
  useReleaseSiklus,
  useSiklusPenugasan,
} from "@/presentation/hooks/use-siklus-penugasan";
import {
  useApproveAktivitasProposal,
  useProposeAktivitas,
  useRejectAktivitasProposal,
} from "@/presentation/hooks/use-aktivitas";
import { useKategoriPekerjaan } from "@/presentation/hooks/use-kategori-pekerjaan";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";
import { getWeekBounds } from "@/shared/utils/siklus-dates";
import {
  AktivitasPelaksanaanSheet,
  type AktivitasPelaksanaanRow,
} from "./aktivitas-pelaksanaan-sheet";

const SIKLUS_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  DIRILIS: "Dirilis",
  BERJALAN: "Berjalan",
  DITUTUP: "Ditutup",
};

type AktivitasRow = {
  id: string;
  name: string;
  status: string;
  code?: string;
  description?: string | null;
  dueDate?: string | Date | null;
  approvalStatus?: string | null;
  origin?: string | null;
  rkAnggotaId?: string;
  siklusId?: string | null;
  kategoriPekerjaanId?: string | null;
};

/** Komponen: TaskPenugasanPanel. */
export function TaskPenugasanPanel({
  aktivitasList,
}: {
  aktivitasList: AktivitasRow[];
}) {
  const { data: session } = useSession();
  const pegawaiId = session?.user?.pegawai?.id;

  const { data: timRes } = useTimList();
  const { data: periodeRes } = useActivePeriode();
  const periode = periodeRes?.data?.[0];

  const myTims = useMemo(() => {
    const all = timRes?.data ?? [];
    if (!pegawaiId) return [];
    return all.filter((t) =>
      t.anggota?.some((a) => a.pegawai.id === pegawaiId),
    );
  }, [timRes?.data, pegawaiId]);

  const [timId, setTimId] = useState("");
  const effectiveTimId = timId || myTims[0]?.id || "";

  const selectedTim = myTims.find((t) => t.id === effectiveTimId);
  const isKetua = !!selectedTim?.anggota?.some(
    (a) => a.pegawai.id === pegawaiId && a.isKetua,
  );

  const { data: siklusRes, isLoading: siklusLoading } = useSiklusPenugasan(
    effectiveTimId,
    "MINGGUAN",
  );
  const siklusList = siklusRes?.data ?? [];
  const activeSiklus =
    siklusList.find((s) => s.status === "DIRILIS" || s.status === "BERJALAN") ??
    siklusList.find((s) => s.status === "DRAFT");

  const createSiklus = useCreateSiklus();
  const releaseSiklus = useReleaseSiklus();
  const closeSiklus = useCloseSiklus();
  const propose = useProposeAktivitas();
  const approve = useApproveAktivitasProposal();
  const reject = useRejectAktivitasProposal();
  const { data: kategoriList } = useKategoriPekerjaan();
  const { data: rkRes } = useRKAnggotaList({});

  const [proposeOpen, setProposeOpen] = useState(false);
  const [proposeName, setProposeName] = useState("");
  const [proposeRkId, setProposeRkId] = useState("");
  const [proposeKategoriId, setProposeKategoriId] = useState("");
  const [proposeJumlahTarget, setProposeJumlahTarget] = useState("");
  const [proposeSatuanTarget, setProposeSatuanTarget] = useState("");
  const [pelaksanaanAktivitas, setPelaksanaanAktivitas] =
    useState<AktivitasPelaksanaanRow | null>(null);
  const [pelaksanaanOpen, setPelaksanaanOpen] = useState(false);

  const pendingUsulan = useMemo(
    () =>
      aktivitasList.filter(
        (a) => a.approvalStatus === "USULAN" && a.origin === "BOTTOM_UP",
      ),
    [aktivitasList],
  );

  const reviewQueue = useMemo(
    () => aktivitasList.filter((a) => a.status === "REVIEW"),
    [aktivitasList],
  );

  const myRkOptions = useMemo(() => {
    const rows = rkRes?.data ?? [];
    if (!pegawaiId) return rows;
    return rows.filter((r: { pegawaiId?: string; anggota?: { pegawaiId: string }[] }) => {
      if (r.pegawaiId === pegawaiId) return true;
      return r.anggota?.some((x) => x.pegawaiId === pegawaiId);
    });
  }, [rkRes?.data, pegawaiId]);

  async function handleBuatSiklus() {
    if (!effectiveTimId || !periode) return;
    const { start, end } = getWeekBounds(new Date());
    await createSiklus.mutateAsync({
      timId: effectiveTimId,
      periodeKinerjaId: periode.id,
      jenis: "MINGGUAN",
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    });
  }

  async function handlePropose() {
    if (!proposeName || !proposeRkId) return;
    await propose.mutateAsync({
      rkAnggotaId: proposeRkId,
      siklusId: activeSiklus?.id,
      kategoriPekerjaanId: proposeKategoriId || undefined,
      name: proposeName,
      jumlahTarget: proposeJumlahTarget ? Number(proposeJumlahTarget) : undefined,
      satuanTarget: proposeSatuanTarget || undefined,
    });
    setProposeOpen(false);
    setProposeName("");
    setProposeJumlahTarget("");
    setProposeSatuanTarget("");
  }

  if (myTims.length === 0) {
    return null;
  }

  return (
    <>
      <Card className="border-border p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2 text-foreground font-medium">
            <CalendarRange className="h-4 w-4" />
            Penugasan periodik
          </div>
          {myTims.length > 1 && (
            <Select value={effectiveTimId} onValueChange={setTimId}>
              <SelectTrigger className="w-full sm:w-56 h-9">
                <SelectValue placeholder="Pilih tim" />
              </SelectTrigger>
              <SelectContent>
                {myTims.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {siklusLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Memuat siklus...
          </div>
        ) : activeSiklus ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-content-secondary">
              Siklus {activeSiklus.startDate.slice(0, 10)} —{" "}
              {activeSiklus.endDate.slice(0, 10)}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-muted text-content-secondary text-xs font-medium">
              {SIKLUS_STATUS_LABEL[activeSiklus.status] ?? activeSiklus.status}
            </span>
            {isKetua && activeSiklus.status === "DRAFT" && (
              <Button
                size="sm"
                onClick={() => releaseSiklus.mutateAsync(activeSiklus.id)}
                disabled={releaseSiklus.isPending}
              >
                <Play className="h-3.5 w-3.5 mr-1" />
                Rilis penugasan
              </Button>
            )}
            {isKetua &&
              (activeSiklus.status === "DIRILIS" ||
                activeSiklus.status === "BERJALAN") && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => closeSiklus.mutateAsync({ siklusId: activeSiklus.id })}
                  disabled={closeSiklus.isPending}
                >
                  Tutup siklus
                </Button>
              )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Belum ada siklus mingguan aktif untuk tim ini.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {isKetua && !activeSiklus && periode && (
            <Button
              size="sm"
              variant="secondary"
              onClick={handleBuatSiklus}
              disabled={createSiklus.isPending}
            >
              {createSiklus.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-1" />
              )}
              Buat siklus mingguan
            </Button>
          )}
          {!isKetua && activeSiklus?.status !== "DRAFT" && (
            <Button size="sm" variant="secondary" onClick={() => setProposeOpen(true)}>
              <Send className="h-4 w-4 mr-1" />
              Usulkan tugas
            </Button>
          )}
        </div>

        {isKetua && pendingUsulan.length > 0 && (
          <div className="border-t border-border pt-3 space-y-2">
            <p className="text-xs font-medium text-content-secondary uppercase tracking-wide">
              Usulan menunggu ({pendingUsulan.length})
            </p>
            {pendingUsulan.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between gap-2 text-sm bg-muted/40 rounded-lg px-3 py-2"
              >
                <span className="truncate">{u.name}</span>
                <div className="flex gap-1 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0"
                    disabled={approve.isPending}
                    onClick={() =>
                      approve.mutateAsync({
                        id: u.id,
                        siklusId: activeSiklus?.id,
                      })
                    }
                  >
                    <Check className="h-4 w-4 text-success" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0"
                    disabled={reject.isPending}
                    onClick={() =>
                      reject.mutateAsync({
                        id: u.id,
                        rejectionReason: "Perlu penyesuaian",
                      })
                    }
                  >
                    <X className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {reviewQueue.length > 0 && (
          <div className="border-t border-border pt-3 space-y-2">
            <p className="text-xs font-medium text-content-secondary uppercase tracking-wide">
              Menunggu verifikasi ({reviewQueue.length})
            </p>
            {reviewQueue.map((a) => (
              <button
                key={a.id}
                type="button"
                className="w-full text-left text-sm bg-warning-bg rounded-lg px-3 py-2 hover:bg-warning/15 transition-colors duration-fast ease-out"
                onClick={() => {
                  const row = aktivitasList.find((x) => x.id === a.id);
                  setPelaksanaanAktivitas({
                    id: a.id,
                    name: a.name,
                    status: a.status,
                    code: row?.code,
                    origin: row?.origin,
                    approvalStatus: row?.approvalStatus,
                    kategoriPekerjaanId: row?.kategoriPekerjaanId,
                    dueDate:
                      row?.dueDate != null
                        ? String(row.dueDate).slice(0, 10)
                        : null,
                    description: row?.description,
                  });
                  setPelaksanaanOpen(true);
                }}
              >
                {a.name}
              </button>
            ))}
          </div>
        )}
      </Card>

      <Dialog open={proposeOpen} onOpenChange={setProposeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Usulkan tugas baru</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Nama tugas</Label>
              <Input
                value={proposeName}
                onChange={(e) => setProposeName(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label>RK Anggota</Label>
              <Select value={proposeRkId} onValueChange={setProposeRkId}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Pilih RK" />
                </SelectTrigger>
                <SelectContent>
                  {myRkOptions.map((r: { id: string; name: string; code: string }) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.code} — {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Kategori pekerjaan (opsional)</Label>
              <Select value={proposeKategoriId} onValueChange={setProposeKategoriId}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Pilih kategori" />
                </SelectTrigger>
                <SelectContent>
                  {(kategoriList ?? []).map((k) => (
                    <SelectItem key={k.id} value={k.id}>
                      {k.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Jumlah target (opsional)</Label>
                <Input
                  type="number"
                  min={0}
                  value={proposeJumlahTarget}
                  onChange={(e) => setProposeJumlahTarget(e.target.value)}
                  placeholder="Contoh: 2"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Satuan target (opsional)</Label>
                <Select value={proposeSatuanTarget || "none"} onValueChange={(v) => setProposeSatuanTarget(v === "none" ? "" : v)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="— Pilih —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Tidak ada —</SelectItem>
                    <SelectItem value="DOKUMEN">Dokumen</SelectItem>
                    <SelectItem value="KEGIATAN">Kegiatan</SelectItem>
                    <SelectItem value="LAPORAN">Laporan</SelectItem>
                    <SelectItem value="ORANG">Orang</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={handlePropose}
              disabled={propose.isPending || !proposeName || !proposeRkId}
            >
              {propose.isPending && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              Kirim usulan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AktivitasPelaksanaanSheet
        aktivitas={pelaksanaanAktivitas}
        isKetua={!!isKetua}
        open={pelaksanaanOpen}
        onOpenChange={setPelaksanaanOpen}
      />
    </>
  );
}
