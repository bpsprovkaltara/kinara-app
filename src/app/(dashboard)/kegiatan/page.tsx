/**
 * Modul: Halaman: /kegiatan
 * Tanggung jawab: Server Component — daftar kegiatan (filter search/proyek/
 * page dari searchParams) + daftar proyek untuk filter/stats via composition
 * dengan paritas otorisasi route GET /api/v1/kegiatan dan /api/v1/proyek
 * (scope fail-closed); interaksi dan dialog tetap di komponen klien
 * (migrasi 016 Task 7).
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { buildPaginationMeta } from "@/shared/utils/pagination";
import { resolveListKegiatanUseCase } from "@/application/composition/kegiatan";
import { resolveListProyekUseCase } from "@/application/composition/proyek";
import { KegiatanListQuerySchema } from "@/shared/validations/kegiatan.validation";
import type { Proyek } from "@/presentation/hooks/use-proyek";
import { KegiatanClient } from "@/presentation/components/kegiatan/kegiatan-client";

/** Batas baris per halaman & jendela daftar proyek — paritas halaman lama. */
const PAGE_LIMIT = 20;
const PROYEK_LIMIT = 100;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function KegiatanSectionLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}

async function KegiatanSection({
  scope,
  q,
  proyekFilter,
  page,
}: {
  scope: { pegawaiId: string; role: string; unitKerjaId: string | null };
  q: string;
  proyekFilter: string;
  page: number;
}) {
  // Paritas GET /api/v1/kegiatan: scope selalu dikirim (fail-closed) dan use
  // case membatasi baris sesuai role/keanggotaan tim pegawai.
  const [listResult, proyekResult] = await Promise.all([
    resolveListKegiatanUseCase().execute({
      filters: {
        ...(proyekFilter !== "all" ? { proyekId: proyekFilter } : {}),
        ...(q ? { search: q } : {}),
        page,
        limit: PAGE_LIMIT,
        scope,
      },
    }),
    // Paritas useProyekList({ limit: "100" }) untuk filter proyek & stats.
    resolveListProyekUseCase().execute({
      filters: { limit: PROYEK_LIMIT, scope },
    }),
  ]);

  const list = unwrap(listResult);
  const proyekListResult = unwrap(proyekResult);
  // Bentuk identik respons API lama (tanggal ISO string) untuk props klien.
  const kegiatanList = JSON.parse(
    JSON.stringify(list.data.map((k) => k.toJSON())),
  ) as any[];
  const proyekList = JSON.parse(
    JSON.stringify(proyekListResult.data.map((p) => p.toJSON())),
  ) as Proyek[];
  const pagination = buildPaginationMeta({
    page,
    limit: PAGE_LIMIT,
    total: list.total,
  });

  return (
    <KegiatanClient
      q={q}
      proyekFilter={proyekFilter}
      page={page}
      kegiatanList={kegiatanList}
      total={list.total}
      totalPages={pagination.totalPages}
      proyekList={proyekList}
    />
  );
}

export default async function KegiatanPage({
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
  // Paritas KegiatanListQuerySchema: proyekId uuid, search trim, page ≥1.
  // Input tidak valid di-fallback ke default (URL hanya di-set dari UI).
  const parsed = KegiatanListQuerySchema.safeParse({
    proyekId: first("proyek") || undefined,
    search: first("q") || undefined,
    page: first("page") || undefined,
  });
  const q = parsed.success ? (parsed.data.search ?? "") : "";
  const proyekFilter =
    parsed.success && parsed.data.proyekId ? parsed.data.proyekId : "all";
  const page = parsed.success ? parsed.data.page : 1;

  // Derive scope domain dari session — paritas route (fail-closed: session
  // tanpa pegawai → scope kosong yang di-resolve use case menjadi "tidak
  // melihat apa pun").
  const pegawai = session.user?.pegawai;
  const scope = {
    pegawaiId: pegawai?.id ?? "__no_pegawai__",
    role: pegawai?.role ?? "",
    unitKerjaId: pegawai?.unitKerja?.id ?? null,
  };

  return (
    <Suspense key={`${q}|${proyekFilter}|${page}`} fallback={<KegiatanSectionLoading />}>
      <KegiatanSection scope={scope} q={q} proyekFilter={proyekFilter} page={page} />
    </Suspense>
  );
}
