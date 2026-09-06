/**
 * Modul: Halaman: /iku
 * Tanggung jawab: Server Component — daftar IKU (filter q/tim/periode/page
 * dari searchParams) via composition dengan paritas otorisasi route
 * GET /api/v1/iku (canAccessIKU + unit scope readUnitIds; akses ditolak →
 * daftar kosong, paritas hook lama), /api/v1/tim (getScopedTimFilters), dan
 * /api/v1/periode (getCachedPeriodeKinerja); default filter periode = periode
 * aktif (paritas useEffect halaman lama, di-resolve server-side); interaksi
 * dan dialog tetap di komponen klien (migrasi 016 Task 7).
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveListIKUUseCase } from "@/application/composition/iku";
import { resolveListTimUseCase } from "@/application/composition/tim";
import { unitScopeOf } from "@/application/composition/policies";
import { canAccessIKU, getScopedTimFilters } from "@/application/policies/role-policy";
import { getUnitKerjaIdFromSession } from "@/application/policies/unit-scope-policy";
import { getCachedPeriodeKinerja } from "@/application/services/cached-data-service";
import { buildPaginationMeta } from "@/shared/utils/pagination";
import { IKUFilterSchema } from "@/shared/validations/iku.validation";
import { PeriodeListQuerySchema } from "@/shared/validations/periode.validation";
import type { IKU } from "@/presentation/hooks/use-iku";
import type { Tim } from "@/presentation/hooks/use-tim";
import type { PeriodeKinerja } from "@/presentation/hooks/use-periode";
import { IKUClient } from "@/presentation/components/iku/iku-client";

/** Batas baris per halaman — paritas halaman lama (hook selalu limit 20). */
const PAGE_LIMIT = 20;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pickParam(raw: Record<string, string | string[] | undefined>, key: string): string {
  const v = raw[key];
  return typeof v === "string" ? v : "";
}

function IKUSectionLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}

async function IKUSection({
  session,
  q,
  timFilter,
  periodeFilter,
  page,
}: {
  session: Awaited<ReturnType<typeof getSafeSession>>;
  q: string;
  timFilter: string;
  periodeFilter: string;
  page: number;
}) {
  // Paritas GET /api/v1/tim (default limit 20 + scoping role) dan
  // GET /api/v1/periode (service cache referensi yang sama).
  const [timResult, periodeResult] = await Promise.all([
    resolveListTimUseCase().execute({
      filters: {
        page: 1,
        limit: PAGE_LIMIT,
        ...getScopedTimFilters(session as never),
      },
    }),
    getCachedPeriodeKinerja(PeriodeListQuerySchema.parse({})),
  ]);
  const timList = JSON.parse(
    JSON.stringify(unwrap(timResult).data.map((t) => t.toJSON())),
  ) as Tim[];
  const periodeList = JSON.parse(
    JSON.stringify(periodeResult.data),
  ) as PeriodeKinerja[];

  // Default filter periode = periode aktif (paritas useEffect halaman lama);
  // hanya saat URL belum membawa filter periode.
  let resolvedPeriodeFilter = periodeFilter;
  if (periodeFilter === "default" && periodeList.length > 0) {
    const activePeriode = periodeList.find((p) => p.isActive);
    resolvedPeriodeFilter = activePeriode
      ? activePeriode.id
      : periodeList[0].id;
  }

  // Paritas GET /api/v1/iku: akses ditolak → daftar kosong (hook lama 403 →
  // data undefined), halaman tetap dirender.
  let ikuList: IKU[] = [];
  let total = 0;
  if (session && canAccessIKU(session as never)) {
    const parsed = IKUFilterSchema.safeParse({
      ...(resolvedPeriodeFilter !== "all" && resolvedPeriodeFilter !== "default"
        ? { periodeId: resolvedPeriodeFilter }
        : {}),
      ...(timFilter !== "all" ? { timId: timFilter } : {}),
      ...(q ? { search: q } : {}),
      page,
      limit: PAGE_LIMIT,
    });
    const filters = parsed.success
      ? parsed.data
      : IKUFilterSchema.parse({ page, limit: PAGE_LIMIT });

    // PPK Prov melihat semua unit di bawahnya; Kab/Kota hanya unit sendiri.
    const unitScope = await unitScopeOf(getUnitKerjaIdFromSession(session as never));
    const result = unwrap(
      await resolveListIKUUseCase().execute({
        filters: {
          ...filters,
          unitKerjaIds:
            unitScope.readUnitIds.length > 0 ? unitScope.readUnitIds : undefined,
        },
      }),
    );
    total = result.total;
    // toJSON sudah menyertakan relasi tim + _count.rkKetua (paritas route).
    ikuList = JSON.parse(
      JSON.stringify(result.data.map((iku) => iku.toJSON())),
    ) as IKU[];
  }

  return (
    <IKUClient
      q={q}
      timFilter={timFilter}
      periodeFilter={resolvedPeriodeFilter}
      page={page}
      ikuList={ikuList}
      total={total}
      totalPages={
        buildPaginationMeta({ page, limit: PAGE_LIMIT, total }).totalPages
      }
      timList={timList}
      periodeList={periodeList}
    />
  );
}

export default async function IKUPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  const raw = await searchParams;
  const q = pickParam(raw, "q").trim();
  const timFilter = pickParam(raw, "tim") || "all";
  // "default" → resolve ke periode aktif di section (paritas efek lama).
  const periodeFilter = pickParam(raw, "periode") || "default";
  const pageParam = Number.parseInt(pickParam(raw, "page"), 10);
  const page = Number.isInteger(pageParam) && pageParam >= 1 ? pageParam : 1;

  return (
    <Suspense
      key={`${q}|${timFilter}|${periodeFilter}|${page}`}
      fallback={<IKUSectionLoading />}
    >
      <IKUSection
        session={session}
        q={q}
        timFilter={timFilter}
        periodeFilter={periodeFilter}
        page={page}
      />
    </Suspense>
  );
}
