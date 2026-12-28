"use client";

/**
 * Modul: Halaman: /laporan-bulanan/[id]
 * Tanggung jawab: Detail laporan bulanan — print-friendly dengan tombol Cetak.
 *   CSS @media print menyembunyikan navigasi dan menampilkan konten laporan penuh.
 */

import { use } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Printer, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { StatStrip } from "@/presentation/components/shared/stat-strip";
import { useLaporanBulanan } from "@/presentation/hooks/use-laporan-bulanan";
import type {
  LaporanTimSnapshot,
  LaporanPegawaiSnapshot,
} from "@/core/services/LaporanBulananBuilder";

const BULAN_NAMES = [
  "", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    DONE: "bg-feedback-success-bg text-content-primary",
    IN_PROGRESS: "bg-feedback-info-bg text-feedback-info",
    TODO: "bg-muted text-content-secondary",
    BLOCKED: "bg-feedback-danger-bg text-feedback-danger",
    REVIEW: "bg-feedback-warning-bg text-content-accent",
    REVISI: "bg-feedback-warning/30 text-content-primary",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${colors[status] ?? "bg-muted text-content-secondary"}`}>
      {status}
    </span>
  );
}

/** Halaman detail laporan bulanan — mendukung print. */
export default function LaporanBulananDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { data: laporan, isLoading, error } = useLaporanBulanan(id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-64 p-6">
        <Loader2 className="h-6 w-6 animate-spin text-content-secondary" />
      </div>
    );
  }

  if (error || !laporan) {
    return (
      <div className="flex flex-col items-center justify-center min-h-64 p-6 gap-3">
        <AlertCircle className="h-8 w-8 text-feedback-danger" />
        <p className="text-content-secondary">Laporan tidak ditemukan.</p>
        <Button variant="outline" onClick={() => router.push("/laporan-bulanan")}>
          Kembali
        </Button>
      </div>
    );
  }

  const snapshot = laporan.snapshot as Record<string, unknown>;
  const isTimScope = laporan.scope === "TIM";

  return (
    <>
      {/* Gaya print — sembunyikan navigasi saat mencetak */}
      <style>{`
        @media print {
          nav, aside, header, [data-sidebar], .no-print {
            display: none !important;
          }
          body {
            font-size: 12pt;
            color: #000;
          }
          .print-page {
            padding: 0 !important;
          }
          .print-card {
            border: 1px solid #ddd;
            break-inside: avoid;
          }
        }
      `}</style>

      <div className="p-6 space-y-6 print-page max-w-4xl mx-auto">
        {/* Toolbar — disembunyikan saat print */}
        <div className="flex items-center justify-between no-print">
          <Button variant="ghost" onClick={() => router.push("/laporan-bulanan")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Kembali
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4 mr-2" />
            Cetak
          </Button>
        </div>

        {/* Header laporan */}
        <div className="border-b pb-4">
          <div className="flex items-center gap-2 mb-1">
            <Badge variant={isTimScope ? "default" : "secondary"}>
              {isTimScope ? "Laporan Tim" : "Laporan Pegawai"}
            </Badge>
            <span className="text-sm text-content-secondary">
              {BULAN_NAMES[laporan.bulan]} {laporan.tahun}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-content-primary">{laporan.judul}</h1>
          <p className="text-sm text-content-secondary mt-1">
            Di-generate pada:{" "}
            {new Date(laporan.generatedAt).toLocaleString("id-ID", {
              dateStyle: "long",
              timeStyle: "short",
            })}
          </p>
        </div>

        {/* Ringkasan statistik dan progres */}
        <Card className="p-4 print-card space-y-3">
          <StatStrip
            label="Ringkasan laporan"
            items={[
              { label: "Total Aktivitas", value: laporan.totalAktivitas },
              { label: "Selesai", value: laporan.aktivitasSelesai },
              { label: "Penyelesaian", value: `${laporan.persenPenyelesaian.toFixed(1)}%` },
              { label: "Total Proyek", value: laporan.totalProyek },
            ]}
          />
          <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-feedback-success rounded-full transition-[width] duration-slow ease-out"
              style={{ width: `${Math.min(laporan.persenPenyelesaian, 100)}%` }}
            />
          </div>
        </Card>

        {/* Breakdown status aktivitas */}
        {snapshot.ringkasan && (snapshot.ringkasan as any).breakdownStatus && (
          <Card className="p-4 print-card">
            <h2 className="text-sm font-semibold text-content-primary mb-3">Breakdown Status</h2>
            <div className="flex flex-wrap gap-3">
              {Object.entries((snapshot.ringkasan as any).breakdownStatus as Record<string, number>).map(
                ([status, count]) => (
                  <div key={status} className="flex items-center gap-2">
                    <StatusBadge status={status} />
                    <span className="text-sm font-medium">{count}</span>
                  </div>
                ),
              )}
            </div>
          </Card>
        )}

        {/* Konten scope TIM */}
        {isTimScope && snapshot.ikuBreakdown && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-content-primary">Breakdown IKU → Proyek</h2>
            {((snapshot as unknown as LaporanTimSnapshot).ikuBreakdown ?? []).map((iku) => (
              <Card key={iku.ikuId} className="p-4 print-card">
                <h3 className="font-medium text-content-primary mb-3">
                  [{iku.ikuCode}] {iku.ikuName}
                </h3>
                {iku.rkKetuaList.map((rkk) => (
                  <div key={rkk.rkKetuaId} className="ml-4 mb-3">
                    <p className="text-sm font-medium text-content-primary mb-2">
                      {rkk.rkKetuaCode} — {rkk.rkKetuaName}
                    </p>
                    <div className="space-y-2 ml-4">
                      {rkk.proyekList.map((p) => (
                        <div key={p.proyekId} className="flex items-center justify-between text-sm">
                          <span className="text-content-secondary">
                            [{p.proyekCode}] {p.proyekName}
                          </span>
                          <span className="text-content-secondary shrink-0 ml-4">
                            {p.aktivitasSelesai}/{p.totalAktivitas} ({p.persenPenyelesaian.toFixed(0)}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </Card>
            ))}
          </div>
        )}

        {/* Capaian anggota (scope TIM) */}
        {isTimScope && snapshot.anggotaCapaian && (
          <Card className="p-4 print-card">
            <h2 className="text-sm font-semibold text-content-primary mb-3">Capaian Anggota</h2>
            <div className="space-y-3">
              {((snapshot as unknown as LaporanTimSnapshot).anggotaCapaian ?? []).map((a) => (
                <div key={a.pegawaiId} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-content-primary">{a.namaLengkap}</p>
                    <p className="text-xs text-content-secondary">{a.nip}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">
                      {a.aktivitasSelesai}/{a.totalAktivitas}
                    </p>
                    <p className="text-xs text-content-secondary">{a.persenPenyelesaian.toFixed(0)}%</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Daftar aktivitas (scope PEGAWAI) */}
        {!isTimScope && snapshot.aktivitasList && (
          <Card className="p-4 print-card">
            <h2 className="text-sm font-semibold text-content-primary mb-3">Daftar Aktivitas</h2>
            <div className="space-y-2">
              {((snapshot as unknown as LaporanPegawaiSnapshot).aktivitasList ?? []).map((a) => (
                <div key={a.aktivitasId} className="flex items-start justify-between gap-3 py-2 border-b border-border-subtle last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-content-primary [overflow-wrap:anywhere]">
                      [{a.code}] {a.name}
                    </p>
                    <p className="text-xs text-content-secondary">{a.proyekName} / {a.rkAnggotaName}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2 shrink-0 max-sm:max-w-28">
                    <StatusBadge status={a.status} />
                    {a.dueDate && (
                      <span className="text-xs text-content-secondary">{a.dueDate}</span>
                    )}
                    {a.tepakWaktu !== null && (
                      <Badge variant={a.tepakWaktu ? "default" : "destructive"} className="text-xs">
                        {a.tepakWaktu ? "Tepat Waktu" : "Terlambat"}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Footer laporan */}
        <div className="border-t pt-4 text-xs text-content-secondary text-center">
          Laporan Bulanan Kinara — Dicetak pada{" "}
          {new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })}
        </div>
      </div>
    </>
  );
}
