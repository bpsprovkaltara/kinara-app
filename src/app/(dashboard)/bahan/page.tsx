/**
 * Modul: Halaman: /bahan
 * Tanggung jawab: Server Component — resolve daftar bahan + tag populer via
 * composition root dari searchParams (filter/paginasi URL, migrasi 016 Task 7);
 * interaksi tabel dan mutasi tetap di komponen klien.
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import {
  resolveBahanRepository,
  resolveListBahanUseCase,
} from "@/application/composition/bahan";
import { unwrap } from "@/interface-adapters/http/unwrap";
import type { BahanData } from "@/presentation/hooks/use-bahan";
import { PageHeader } from "@/presentation/components/shared/page-header";
import { BahanClient } from "@/presentation/components/bahan/bahan-client";

/** Batas baris per halaman — paritas PAGE_LIMIT halaman lama. */
const PAGE_LIMIT = 20;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function BahanSectionLoading() {
  return (
    <div className="flex justify-center py-16">
      <Loader2 className="h-8 w-8 animate-spin text-navy-400" />
    </div>
  );
}

async function BahanSection({
  unitKerjaId,
  pegawaiId,
  q,
  tag,
  scope,
  page,
}: {
  unitKerjaId?: string;
  pegawaiId: string;
  q?: string;
  tag?: string;
  scope?: "UNIT" | "PERSONAL";
  page: number;
}) {
  // Paritas GET /api/v1/bahan: viewerPegawaiId agar bahan PERSONAL hanya
  // terlihat oleh pembuatnya.
  const [listResult, tags] = await Promise.all([
    resolveListBahanUseCase().execute({
      ...(unitKerjaId ? { unitKerjaId } : {}),
      ...(q ? { search: q } : {}),
      ...(tag ? { tag } : {}),
      ...(scope ? { scope } : {}),
      page,
      limit: PAGE_LIMIT,
      viewerPegawaiId: pegawaiId || undefined,
    }),
    unitKerjaId
      ? resolveBahanRepository().listDistinctTags(unitKerjaId)
      : Promise.resolve([] as string[]),
  ]);
  const { data, total } = unwrap(listResult);
  // Bentuk identik respons API lama (tanggal ISO string) untuk props klien.
  const items = JSON.parse(JSON.stringify(data.map((b) => b.toJSON()))) as BahanData[];
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <BahanClient
      items={items}
      total={total}
      totalPages={totalPages}
      tags={tags}
      unitKerjaId={unitKerjaId}
      q={q}
      tag={tag}
      scope={scope}
      page={page}
    />
  );
}

export default async function BahanPage({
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
  // Paritas BahanListQuerySchema: search trim 1..100, tag lowercase maks 50.
  const q = first("q")?.trim().slice(0, 100) || undefined;
  const tag = first("tag")?.trim().toLowerCase().slice(0, 50) || undefined;
  const scopeRaw = first("scope");
  const scope = scopeRaw === "UNIT" || scopeRaw === "PERSONAL" ? scopeRaw : undefined;
  const page = Math.max(1, Number.parseInt(first("page") ?? "1", 10) || 1);

  const pegawaiId = session.user?.pegawai?.id ?? "";
  const unitKerjaId = session.user?.pegawai?.unitKerja?.id;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bahan"
        description="Materi referensi unit kerja — dapat dilampirkan ke proyek atau kegiatan."
      />
      {/* key per kombinasi filter agar pergantian filter menampilkan fallback
          spinner (paritas isLoading tabel lama). */}
      <Suspense key={[q, tag, scope, page].join("|")} fallback={<BahanSectionLoading />}>
        <BahanSection
          unitKerjaId={unitKerjaId}
          pegawaiId={pegawaiId}
          q={q}
          tag={tag}
          scope={scope}
          page={page}
        />
      </Suspense>
    </div>
  );
}
