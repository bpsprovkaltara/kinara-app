/**
 * Modul: Halaman: /proyek
 * Tanggung jawab: Server Component — resolve daftar proyek (filter
 * search/status/page dari searchParams) + stats agregat via composition
 * dengan paritas otorisasi route GET /api/v1/proyek (migrasi 016 Task 7);
 * interaksi dan dialog tetap di komponen klien.
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { resolveListProyekUseCase } from "@/application/composition/proyek";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { buildPaginationMeta } from "@/shared/utils/pagination";
import { ProyekListQuerySchema } from "@/shared/validations/proyek.validation";
import type { Proyek } from "@/presentation/hooks/use-proyek";
import { ProyekClient, type ProyekStats } from "@/presentation/components/proyek/proyek-client";

/** Batas baris per halaman & jendela stats — paritas halaman lama. */
const PAGE_LIMIT = 20;
const STATS_LIMIT = 100;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function ProyekSectionLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}

async function ProyekSection({
  scope,
  q,
  status,
  page,
}: {
  scope: { pegawaiId: string; role: string; unitKerjaId: string | null };
  q: string;
  status: string;
  page: number;
}) {
  // Paritas GET /api/v1/proyek: scope selalu dikirim (fail-closed) dan repo
  // membatasi baris sesuai role/keanggotaan tim pegawai.
  const [listResult, statsResult] = await Promise.all([
    resolveListProyekUseCase().execute({
      filters: {
        ...(q ? { search: q } : {}),
        ...(status !== "all" ? { status } : {}),
        page,
        limit: PAGE_LIMIT,
        scope,
      },
    }),
    // Paritas useProyekList({ limit: "100" }) untuk stats tanpa filter.
    resolveListProyekUseCase().execute({
      filters: { limit: STATS_LIMIT, scope },
    }),
  ]);

  const list = unwrap(listResult);
  const statsList = unwrap(statsResult);
  // Bentuk identik respons API lama (tanggal ISO string) untuk props klien.
  const proyekList = JSON.parse(
    JSON.stringify(list.data.map((p) => p.toJSON())),
  ) as Proyek[];
  const stats: ProyekStats = {
    total: statsList.data.length,
    berjalan: statsList.data.filter((p) => p.toJSON().status === "BERJALAN").length,
    draft: statsList.data.filter((p) => p.toJSON().status === "DRAFT").length,
    selesai: statsList.data.filter((p) => p.toJSON().status === "SELESAI").length,
  };
  const pagination = buildPaginationMeta({
    page,
    limit: PAGE_LIMIT,
    total: list.total,
  });

  return (
    <ProyekClient
      proyekList={proyekList}
      total={list.total}
      totalPages={pagination.totalPages}
      page={page}
      q={q}
      status={status}
      stats={stats}
    />
  );
}

export default async function ProyekPage({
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
  // Paritas ProyekListQuerySchema: search trim ≤100, status enum, page ≥1.
  // Input tidak valid di-fallback ke default (URL hanya di-set dari UI).
  const parsed = ProyekListQuerySchema.safeParse({
    search: first("q") || undefined,
    status: first("status") || undefined,
    page: first("page") || undefined,
  });
  const q = parsed.success ? (parsed.data.search ?? "") : "";
  const status = parsed.success ? (parsed.data.status ?? "all") : "all";
  const page = parsed.success ? parsed.data.page : 1;

  // Derive scope domain dari session — paritas route (fail-closed: session
  // tanpa pegawai → scope kosong yang di-resolve repo menjadi "tidak
  // melihat apa pun").
  const pegawai = session.user?.pegawai;
  const scope = {
    pegawaiId: pegawai?.id ?? "__no_pegawai__",
    role: pegawai?.role ?? "",
    unitKerjaId: pegawai?.unitKerja?.id ?? null,
  };

  return (
    <Suspense key={`${q}|${status}|${page}`} fallback={<ProyekSectionLoading />}>
      <ProyekSection scope={scope} q={q} status={status} page={page} />
    </Suspense>
  );
}
