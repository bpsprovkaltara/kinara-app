/**
 * Modul: Halaman: /laporan-bulanan/[id]
 * Tanggung jawab: Server Component — detail laporan bulanan print-friendly;
 * data diresolve via composition dengan paritas otorisasi route
 * GET /api/v1/laporan-bulanan/[id] (migrasi 016 Task 7). CSS @media print
 * menyembunyikan navigasi dan menampilkan konten laporan penuh; interaksi
 * hanya toolbar Kembali/Cetak di komponen klien.
 */

import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Target,
} from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Badge } from "@/presentation/components/ui/badge";
import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { resolveGetLaporanBulananUseCase } from "@/application/composition/laporan-bulanan";
import { evaluateLaporanBulananAccessPolicy } from "@/application/composition/policies";
import { isAdminOrHR } from "@/application/policies/role-policy";
import type { LaporanScope } from "@/core/entities/LaporanBulanan";
import type {
  LaporanTimSnapshot,
  LaporanPegawaiSnapshot,
} from "@/core/services/LaporanBulananBuilder";
import type { LaporanBulananDTO } from "@/presentation/hooks/use-laporan-bulanan";
import { LaporanDetailToolbar } from "@/presentation/components/laporan-bulanan/laporan-detail-toolbar";

const BULAN_NAMES = [
  "", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    DONE: "bg-green-100 text-green-700",
    IN_PROGRESS: "bg-blue-100 text-blue-700",
    TODO: "bg-gray-100 text-gray-600",
    BLOCKED: "bg-red-100 text-red-700",
    REVIEW: "bg-yellow-100 text-yellow-700",
    REVISI: "bg-orange-100 text-orange-700",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${colors[status] ?? "bg-gray-100 text-gray-600"}`}>
      {status}
    </span>
  );
}

/** Halaman detail laporan bulanan — mendukung print. */
export default async function LaporanBulananDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  // Paritas GET /api/v1/laporan-bulanan/[id]: 404/403 lama sama-sama
  // ditampilkan klien sebagai "Laporan tidak ditemukan" — jadi laporan
  // hanya dirender bila ditemukan DAN akses diizinkan policy.
  const pegawaiId = session.user?.pegawai?.id ?? "";
  const result = await resolveGetLaporanBulananUseCase().execute(id);
  let laporan: LaporanBulananDTO | null = null;
  if (result.ok) {
    const entity = result.value.laporan;
    const allowed = isAdminOrHR(session)
      ? true
      : pegawaiId
        ? (
            await evaluateLaporanBulananAccessPolicy(
              pegawaiId,
              entity.scope as LaporanScope,
              entity.timId,
              entity.pegawaiId,
            )
          ).allowed
        : false;
    if (allowed) {
      // Bentuk identik respons API lama (tanggal ISO string).
      laporan = JSON.parse(JSON.stringify(entity.toJSON())) as LaporanBulananDTO;
    }
  }

  if (!laporan) {
    return (
      <div className="flex flex-col items-center justify-center min-h-64 p-6 gap-3">
        <AlertCircle className="h-8 w-8 text-red-400" />
        <p className="text-gray-600">Laporan tidak ditemukan.</p>
        <Link href="/laporan-bulanan">
          <Button variant="outline">Kembali</Button>
        </Link>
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
        <LaporanDetailToolbar />

        {/* Header laporan */}
        <div className="border-b pb-4">
          <div className="flex items-center gap-2 mb-1">
            <Badge variant={isTimScope ? "default" : "secondary"}>
              {isTimScope ? "Laporan Tim" : "Laporan Pegawai"}
            </Badge>
            <span className="text-sm text-gray-500">
              {BULAN_NAMES[laporan.bulan]} {laporan.tahun}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{laporan.judul}</h1>
          <p className="text-sm text-gray-500 mt-1">
            Di-generate pada:{" "}
            {new Date(laporan.generatedAt).toLocaleString("id-ID", {
              dateStyle: "long",
              timeStyle: "short",
            })}
          </p>
        </div>

        {/* Ringkasan statistik */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            {
              label: "Total Aktivitas",
              value: laporan.totalAktivitas,
              icon: <Target className="h-4 w-4 text-gray-400" />,
            },
            {
              label: "Selesai",
              value: laporan.aktivitasSelesai,
              icon: <CheckCircle2 className="h-4 w-4 text-green-500" />,
            },
            {
              label: "% Penyelesaian",
              value: `${laporan.persenPenyelesaian.toFixed(1)}%`,
              icon: <Clock className="h-4 w-4 text-blue-500" />,
            },
            {
              label: "Total Proyek",
              value: laporan.totalProyek,
              icon: <Target className="h-4 w-4 text-purple-500" />,
            },
          ].map((stat) => (
            <Card key={stat.label} className="p-4 print-card">
              <div className="flex items-center gap-2 mb-1">
                {stat.icon}
                <span className="text-xs text-gray-500">{stat.label}</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
            </Card>
          ))}
        </div>

        {/* Progress bar global */}
        <Card className="p-4 print-card">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-gray-700">Progress Keseluruhan</span>
            <span className="text-sm font-bold text-gray-900">
              {laporan.persenPenyelesaian.toFixed(1)}%
            </span>
          </div>
          <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-green-500 rounded-full transition-all"
              style={{ width: `${Math.min(laporan.persenPenyelesaian, 100)}%` }}
            />
          </div>
        </Card>

        {/* Breakdown status aktivitas */}
        {snapshot.ringkasan && (snapshot.ringkasan as any).breakdownStatus && (
          <Card className="p-4 print-card">
            <h2 className="text-sm font-semibold text-gray-700 mb-3">Breakdown Status</h2>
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
            <h2 className="text-lg font-semibold text-gray-800">Breakdown IKU → Proyek</h2>
            {((snapshot as unknown as LaporanTimSnapshot).ikuBreakdown ?? []).map((iku) => (
              <Card key={iku.ikuId} className="p-4 print-card">
                <h3 className="font-medium text-gray-900 mb-3">
                  [{iku.ikuCode}] {iku.ikuName}
                </h3>
                {iku.rkKetuaList.map((rkk) => (
                  <div key={rkk.rkKetuaId} className="ml-4 mb-3">
                    <p className="text-sm font-medium text-gray-700 mb-2">
                      {rkk.rkKetuaCode} — {rkk.rkKetuaName}
                    </p>
                    <div className="space-y-2 ml-4">
                      {rkk.proyekList.map((p) => (
                        <div key={p.proyekId} className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">
                            [{p.proyekCode}] {p.proyekName}
                          </span>
                          <span className="text-gray-500 shrink-0 ml-4">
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
            <h2 className="text-sm font-semibold text-gray-700 mb-3">Capaian Anggota</h2>
            <div className="space-y-3">
              {((snapshot as unknown as LaporanTimSnapshot).anggotaCapaian ?? []).map((a) => (
                <div key={a.pegawaiId} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{a.namaLengkap}</p>
                    <p className="text-xs text-gray-500">{a.nip}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">
                      {a.aktivitasSelesai}/{a.totalAktivitas}
                    </p>
                    <p className="text-xs text-gray-500">{a.persenPenyelesaian.toFixed(0)}%</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Daftar aktivitas (scope PEGAWAI) */}
        {!isTimScope && snapshot.aktivitasList && (
          <Card className="p-4 print-card">
            <h2 className="text-sm font-semibold text-gray-700 mb-3">Daftar Aktivitas</h2>
            <div className="space-y-2">
              {((snapshot as unknown as LaporanPegawaiSnapshot).aktivitasList ?? []).map((a) => (
                <div key={a.aktivitasId} className="flex items-start justify-between gap-3 py-2 border-b border-gray-50 last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      [{a.code}] {a.name}
                    </p>
                    <p className="text-xs text-gray-500">{a.proyekName} / {a.rkAnggotaName}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={a.status} />
                    {a.dueDate && (
                      <span className="text-xs text-gray-400">{a.dueDate}</span>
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
        <div className="border-t pt-4 text-xs text-gray-400 text-center">
          Laporan Bulanan Kinara — Dicetak pada{" "}
          {new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })}
        </div>
      </div>
    </>
  );
}
