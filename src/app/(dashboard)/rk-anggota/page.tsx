/**
 * Modul: Halaman: /rk-anggota
 * Tanggung jawab: Server Component — daftar RK Anggota (filter q/status/
 * proyek/page dari searchParams) via composition dengan paritas otorisasi
 * route GET /api/v1/rk-anggota (use case scoped fail-closed + DTO mapper
 * eksplisit) dan /api/v1/proyek (limit 100 untuk filter & lookup tabel);
 * stats dihitung dari jendela 100 baris seperti halaman lama; interaksi dan
 * dialog tetap di komponen klien (migrasi 016 Task 7).
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { buildPaginationMeta } from "@/shared/utils/pagination";
import { resolveListRKAnggotaUseCase } from "@/application/composition/rk-anggota";
import { resolveListProyekUseCase } from "@/application/composition/proyek";
import { RKAnggotaListQuerySchema } from "@/shared/validations/rk-anggota.validation";
import { toRKAnggotaListItemDto } from "@/app/api/v1/rk-anggota/rk-anggota-list.dto";
import type { Proyek } from "@/presentation/hooks/use-proyek";
import { RKAnggotaClient } from "@/presentation/components/rk-anggota/rk-anggota-client";

/** Batas baris per halaman & jendela stats/proyek — paritas halaman lama. */
const PAGE_LIMIT = 20;
const STATS_LIMIT = 100;
const PROYEK_LIMIT = 100;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function RKAnggotaSectionLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}

async function RKAnggotaSection({
  scope,
  q,
  statusFilter,
  proyekFilter,
  page,
  isAdmin,
  userPegawaiId,
}: {
  scope: { pegawaiId: string; role: string; unitKerjaId: string | null };
  q: string;
  statusFilter: string;
  proyekFilter: string;
  page: number;
  isAdmin: boolean;
  userPegawaiId: string;
}) {
  // Paritas GET /api/v1/rk-anggota: scope selalu dikirim (fail-closed).
  const [listResult, statsResult, proyekResult] = await Promise.all([
    resolveListRKAnggotaUseCase().execute({
      filters: {
        ...(proyekFilter !== "all" ? { proyekId: proyekFilter } : {}),
        ...(q ? { search: q } : {}),
        ...(statusFilter !== "all" ? { status: statusFilter as never } : {}),
        page,
        limit: PAGE_LIMIT,
        scope,
      },
    }),
    // Jendela stats 100 baris (hanya filter proyek) — paritas halaman lama.
    resolveListRKAnggotaUseCase().execute({
      filters: {
        ...(proyekFilter !== "all" ? { proyekId: proyekFilter } : {}),
        limit: STATS_LIMIT,
        scope,
      },
    }),
    // Paritas useProyekList({ limit: "100" }) untuk filter, lookup tabel,
    // dan resolusi tim di dialog (proyek → rkKetua → tim).
    resolveListProyekUseCase().execute({
      filters: { limit: PROYEK_LIMIT, scope },
    }),
  ]);

  const list = unwrap(listResult);
  const statsList = unwrap(statsResult);
  const proyekListResult = unwrap(proyekResult);

  // Mapper DTO sama dengan route agar shape FE terjaga (termasuk jabatan);
  // fallback string kosong mengikuti mapping route.
  const rkList = JSON.parse(
    JSON.stringify(
      list.data.map((entity) => {
        const props = entity.toJSON();
        return toRKAnggotaListItemDto({
          id: props.id,
          proyekId: props.proyekId,
          code: props.code,
          name: props.name,
          description: props.description ?? null,
          status: props.status,
          sortOrder: props.sortOrder,
          createdAt: props.createdAt,
          updatedAt: props.updatedAt,
          anggota: (props.anggota ?? []).map((a) => ({
            id: a.id,
            pegawaiId: a.pegawaiId,
            pegawai: {
              id: a.pegawai?.id ?? "",
              namaLengkap: a.pegawai?.namaLengkap ?? "",
              nip: a.pegawai?.nip ?? "",
              jabatan: a.pegawai?.jabatan ?? "",
            },
          })),
        });
      }),
    ),
  ) as any[];

  const statsWindow = statsList.data.map((e) => e.toJSON());
  const stats = {
    total: statsWindow.length,
    draft: statsWindow.filter((rk) => rk.status === "DRAFT").length,
    disetujui: statsWindow.filter((rk) => rk.status === "DISETUJUI").length,
    final: statsWindow.filter((rk) => rk.status === "FINAL").length,
  };

  const proyekList = JSON.parse(
    JSON.stringify(proyekListResult.data.map((p) => p.toJSON())),
  ) as Proyek[];

  const pagination = buildPaginationMeta({
    page,
    limit: PAGE_LIMIT,
    total: list.total,
  });

  return (
    <RKAnggotaClient
      q={q}
      statusFilter={statusFilter}
      proyekFilter={proyekFilter}
      page={page}
      rkList={rkList}
      total={list.total}
      totalPages={pagination.totalPages}
      stats={stats}
      proyekList={proyekList}
      userPegawaiId={userPegawaiId}
      isAdmin={isAdmin}
    />
  );
}

export default async function RKAnggotaPage({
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
  // Paritas RKAnggotaListQuerySchema: proyekId uuid, search trim, status enum,
  // page ≥1. Input tidak valid di-fallback ke default (URL di-set dari UI).
  const parsed = RKAnggotaListQuerySchema.safeParse({
    proyekId: first("proyek") || undefined,
    search: first("q") || undefined,
    status: first("status") || undefined,
    page: first("page") || undefined,
  });
  const q = parsed.success ? (parsed.data.search ?? "") : "";
  const statusFilter =
    parsed.success && parsed.data.status ? parsed.data.status : "all";
  const proyekFilter =
    parsed.success && parsed.data.proyekId ? parsed.data.proyekId : "all";
  const page = parsed.success ? parsed.data.page : 1;

  // Derive scope domain dari session — paritas route (fail-closed: session
  // tanpa pegawai → scope yang di-resolve use case menjadi "tidak melihat
  // apa pun").
  const pegawai = session.user?.pegawai;
  const scope = {
    pegawaiId: pegawai?.id ?? "__no_pegawai__",
    role: pegawai?.role ?? "",
    unitKerjaId: pegawai?.unitKerja?.id ?? null,
  };

  // Paritas halaman lama: admin/atasan (PPK/ADMIN_HR/ATASAN) boleh
  // menyetujui/merevisi; selain itu hanya ketua tim proyek terpilih.
  const isAdmin = ["PPK", "ADMIN_HR", "ATASAN"].includes(scope.role);

  // Pegawai session sebagai pilihan awal anggota — paritas halaman lama
  // (fallback ke user id bila pegawai tidak ada).
  const userPegawaiId = pegawai?.id ?? (session.user?.id as string) ?? "";

  return (
    <Suspense
      key={`${q}|${statusFilter}|${proyekFilter}|${page}`}
      fallback={<RKAnggotaSectionLoading />}
    >
      <RKAnggotaSection
        scope={scope}
        q={q}
        statusFilter={statusFilter}
        proyekFilter={proyekFilter}
        page={page}
        isAdmin={isAdmin}
        userPegawaiId={userPegawaiId}
      />
    </Suspense>
  );
}
