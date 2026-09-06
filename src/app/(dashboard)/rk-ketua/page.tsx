/**
 * Modul: Halaman: /rk-ketua
 * Tanggung jawab: Server Component — daftar RK Ketua (filter iku/tim dari
 * searchParams) via composition dengan paritas otorisasi route
 * GET /api/v1/rk-ketua (repository scoped fail-closed), /api/v1/iku
 * (canAccessIKU + unit scope), dan /api/v1/tim (getScopedTimFilters);
 * interaksi dan dialog tetap di komponen klien (migrasi 016 Task 7).
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveRKKetuaRepository } from "@/application/composition/rk-ketua";
import { resolveListIKUUseCase } from "@/application/composition/iku";
import { resolveListTimUseCase } from "@/application/composition/tim";
import { unitScopeOf } from "@/application/composition/policies";
import { canAccessIKU, getScopedTimFilters } from "@/application/policies/role-policy";
import { getUnitKerjaIdFromSession } from "@/application/policies/unit-scope-policy";
import { RKKetuaListQuerySchema } from "@/shared/validations/rk-ketua.validation";
import { IKUFilterSchema } from "@/shared/validations/iku.validation";
import type { RKKetua } from "@/presentation/hooks/use-rk-ketua";
import type { IKU } from "@/presentation/hooks/use-iku";
import type { Tim } from "@/presentation/hooks/use-tim";
import { RKKetuaClient } from "@/presentation/components/rk-ketua/rk-ketua-client";

/** Batas baris default — paritas halaman lama (hook tanpa limit → default route). */
const PAGE_LIMIT = 20;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pickParam(raw: Record<string, string | string[] | undefined>, key: string): string {
  const v = raw[key];
  return typeof v === "string" ? v : "";
}

function RKKetuaSectionLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}

async function RKKetuaSection({
  scope,
  session,
  ikuFilter,
  timFilter,
}: {
  scope: { pegawaiId: string; role: string; unitKerjaId: string | null };
  session: Awaited<ReturnType<typeof getSafeSession>>;
  ikuFilter: string;
  timFilter: string;
}) {
  // Paritas GET /api/v1/rk-ketua: input tidak valid → fallback default.
  const parsed = RKKetuaListQuerySchema.safeParse({
    ikuId: ikuFilter !== "all" ? ikuFilter || undefined : undefined,
    timId: timFilter !== "all" ? timFilter || undefined : undefined,
  });
  const q = parsed.success ? parsed.data : RKKetuaListQuerySchema.parse({});

  // Route memakai repository scoped langsung — RSC mengikuti paritas itu.
  const repository = resolveRKKetuaRepository();
  const filters = { ikuId: q.ikuId, timId: q.timId };
  const [data, total] = await Promise.all([
    repository.findAllInScope({ ...filters, page: q.page, limit: q.limit }, scope),
    repository.countInScope(filters, scope),
  ]);

  // Bentuk identik respons API lama (relasi iku/tim/_count + tanggal ISO).
  const rkKetuaList = JSON.parse(
    JSON.stringify(data.map((item) => item.toJSON())),
  ) as RKKetua[];

  // Paritas GET /api/v1/iku untuk filter & dialog create (canAccessIKU +
  // pembatasan readUnitIds; akses ditolak → daftar kosong, paritas 403 hook).
  let ikuList: IKU[] = [];
  if (session && canAccessIKU(session as never)) {
    const vf = IKUFilterSchema.parse({});
    const unitScope = await unitScopeOf(getUnitKerjaIdFromSession(session as never));
    const ikuResult = unwrap(
      await resolveListIKUUseCase().execute({
        filters: {
          ...vf,
          // PPK Prov melihat semua unit di bawahnya; Kab/Kota hanya unit sendiri
          unitKerjaIds:
            unitScope.readUnitIds.length > 0 ? unitScope.readUnitIds : undefined,
        },
      }),
    );
    ikuList = JSON.parse(
      JSON.stringify(ikuResult.data.map((iku) => iku.toJSON())),
    ) as IKU[];
  }

  // Paritas GET /api/v1/tim (default limit 20 + scoping role).
  const timResult = unwrap(
    await resolveListTimUseCase().execute({
      filters: {
        page: 1,
        limit: PAGE_LIMIT,
        ...getScopedTimFilters(session as never),
      },
    }),
  );
  const timList = JSON.parse(
    JSON.stringify(timResult.data.map((t) => t.toJSON())),
  ) as Tim[];

  // Hanya PPK yang dapat mengubah status persetujuan di dialog edit.
  const canApprove = scope.role === "PPK";

  return (
    <RKKetuaClient
      ikuFilter={ikuFilter}
      timFilter={timFilter}
      rkKetuaList={rkKetuaList}
      total={total}
      ikuList={ikuList}
      timList={timList}
      canApprove={canApprove}
    />
  );
}

export default async function RKKetuaPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  const raw = await searchParams;
  const ikuFilter = pickParam(raw, "iku") || "all";
  const timFilter = pickParam(raw, "tim") || "all";

  // Derive scope domain dari session — paritas route (fail-closed).
  const pegawai = session.user?.pegawai;
  const scope = {
    pegawaiId: pegawai?.id ?? "__no_pegawai__",
    role: pegawai?.role ?? "",
    unitKerjaId: pegawai?.unitKerja?.id ?? null,
  };

  return (
    <Suspense
      key={`${ikuFilter}|${timFilter}`}
      fallback={<RKKetuaSectionLoading />}
    >
      <RKKetuaSection
        scope={scope}
        session={session}
        ikuFilter={ikuFilter}
        timFilter={timFilter}
      />
    </Suspense>
  );
}
