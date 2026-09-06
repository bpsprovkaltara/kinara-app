/**
 * Modul: Halaman: /laporan-bulanan
 * Tanggung jawab: Server Component — resolve daftar laporan bulanan via
 * composition root dari searchParams (filter tahun/bulan URL, migrasi 016
 * Task 7) dengan paritas otorisasi route GET /api/v1/laporan-bulanan;
 * interaksi dan dialog tetap di komponen klien.
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { resolveListLaporanBulananUseCase } from "@/application/composition/laporan-bulanan";
import { getKetuaTimIds } from "@/application/composition/policies";
import { isAdminOrHR } from "@/application/policies/role-policy";
import { unwrap } from "@/interface-adapters/http/unwrap";
import type { LaporanBulananFilters } from "@/core/repositories/ILaporanBulananRepository";
import type { LaporanBulananDTO } from "@/presentation/hooks/use-laporan-bulanan";
import { LaporanBulananClient } from "@/presentation/components/laporan-bulanan/laporan-bulanan-client";

/** Batas baris per halaman — paritas default LaporanBulananListQuerySchema. */
const PAGE_LIMIT = 20;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function LaporanSectionLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}

async function LaporanSection({
  session,
  tahun,
  bulan,
}: {
  session: NonNullable<Awaited<ReturnType<typeof getSafeSession>>>;
  tahun?: number;
  bulan?: number;
}) {
  const pegawaiId = session.user?.pegawai?.id ?? "";

  // Paritas LaporanBulananListQuerySchema: tahun 2020..2100, bulan 1..12.
  const filters: LaporanBulananFilters = {
    ...(tahun ? { tahun } : {}),
    ...(bulan ? { bulan } : {}),
    page: 1,
    limit: PAGE_LIMIT,
  };
  // Paritas GET /api/v1/laporan-bulanan: non-admin hanya melihat laporan
  // miliknya sendiri + laporan tim yang diketuai (viewerScoping); halaman
  // tidak memfilter timId/pegawaiId sehingga cabang verifikasi IDOR route
  // tidak tercapai.
  if (!isAdminOrHR(session)) {
    filters.viewerScoping = {
      pegawaiId,
      timIds: pegawaiId ? await getKetuaTimIds(pegawaiId) : [],
    };
  }

  const { data } = unwrap(
    await resolveListLaporanBulananUseCase().execute(filters),
  );
  // Bentuk identik respons API lama (tanggal ISO string) untuk props klien.
  const items = JSON.parse(
    JSON.stringify(data.map((laporan) => laporan.toJSON())),
  ) as LaporanBulananDTO[];

  return (
    <LaporanBulananClient
      items={items}
      tahun={tahun}
      bulan={bulan}
      pegawaiId={pegawaiId || undefined}
    />
  );
}

export default async function LaporanBulananPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  const raw = await searchParams;
  const first = (key: string) => {
    const value = raw[key];
    return typeof value === "string" ? value : value?.[0];
  };
  // ?tahun=all = semua tahun; tanpa param = tahun berjalan (default UI lama).
  const tahunRaw = first("tahun");
  const tahunNum = tahunRaw ? Number.parseInt(tahunRaw, 10) : NaN;
  const tahun =
    tahunRaw === "all"
      ? undefined
      : Number.isFinite(tahunNum) && tahunNum >= 2020 && tahunNum <= 2100
        ? tahunNum
        : new Date().getFullYear();
  const bulanRaw = first("bulan");
  const bulanNum = bulanRaw ? Number.parseInt(bulanRaw, 10) : NaN;
  const bulan =
    Number.isFinite(bulanNum) && bulanNum >= 1 && bulanNum <= 12 ? bulanNum : undefined;

  return (
    <Suspense key={`${tahun ?? "all"}|${bulan ?? ""}`} fallback={<LaporanSectionLoading />}>
      <LaporanSection session={session} tahun={tahun} bulan={bulan} />
    </Suspense>
  );
}
