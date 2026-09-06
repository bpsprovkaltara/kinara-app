/**
 * Modul: Halaman: /pegawai
 * Tanggung jawab: Server Component — resolve daftar pegawai (filter
 * search/status/jenisJabatan/page dari searchParams) via composition dengan
 * paritas penuh route GET /api/v1/pegawai (gate canAccessPegawai, scope
 * fail-closed, mapping DTO identik); interaksi dan kartu sinkronisasi
 * Menara tetap di komponen klien (migrasi 016 Task 7).
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { canAccessPegawai } from "@/application/policies/role-policy";
import { resolveListPegawaiUseCase } from "@/application/composition/pegawai";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { buildPaginationMeta } from "@/shared/utils/pagination";
import { pegawaiFilterSchema } from "@/shared/validations/pegawai.validation";
import { toPegawaiListItemDto } from "@/app/api/v1/pegawai/pegawai-list.dto";
import type { PegawaiData } from "@/presentation/hooks/use-pegawai";
import { PegawaiClient } from "@/presentation/components/pegawai/pegawai-client";

/** Batas baris per halaman — paritas halaman lama (limit "20"). */
const PAGE_LIMIT = 20;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function PegawaiSectionLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}

async function PegawaiSection({
  scope,
  q,
  status,
  jenisJabatan,
  page,
  canSyncMenara,
}: {
  scope: { pegawaiId: string; role: string; unitKerjaId: string | null };
  q: string;
  status: string;
  jenisJabatan: string;
  page: number;
  canSyncMenara: boolean;
}) {
  // Paritas GET /api/v1/pegawai: scope selalu dikirim (fail-closed) dan repo
  // membatasi baris sesuai role/scope pegawai.
  const result = unwrap(
    await resolveListPegawaiUseCase().execute({
      filters: {
        ...(q ? { search: q } : {}),
        ...(status ? { status } : {}),
        ...(jenisJabatan ? { jenisJabatan } : {}),
        page,
        limit: PAGE_LIMIT,
        scope,
      },
    }),
  );

  // Mapping entity → DTO identik route (null→undefined), lalu JSON round-trip
  // agar bentuk tanggal ISO string sama dengan respons API lama.
  const items = result.data.map((entity) => {
    const props = entity.toJSON();
    return toPegawaiListItemDto({
      id: props.id,
      userId: props.userId,
      unitKerjaId: props.unitKerjaId,
      role: props.role,
      nip: props.nip,
      nipBps: props.nipBps ?? null,
      namaLengkap: props.namaLengkap,
      email: props.email,
      nomorHp: props.nomorHp ?? null,
      jabatan: props.jabatan,
      jenisJabatan: props.jenisJabatan,
      golongan: props.golongan,
      eselon: props.eselon ?? null,
      atasanId: props.atasanId ?? null,
      tanggalMasuk: props.tanggalMasuk,
      status: props.status,
      foto: props.foto ?? null,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      unitKerja: props.unitKerja ?? { id: "", name: "", code: "" },
      user: props.user
        ? { id: props.user.id, email: props.user.email, name: props.user.name ?? null, isActive: props.user.isActive ?? false }
        : { id: "", email: "", name: null, isActive: false },
      atasan: props.atasan ?? null,
    });
  });
  const pegawaiList = JSON.parse(JSON.stringify(items)) as PegawaiData[];
  const pagination = buildPaginationMeta({
    page,
    limit: PAGE_LIMIT,
    total: result.total,
  });

  return (
    <PegawaiClient
      pegawaiList={pegawaiList}
      total={result.total}
      totalPages={pagination.totalPages}
      page={page}
      q={q}
      status={status}
      jenisJabatan={jenisJabatan}
      canSyncMenara={canSyncMenara}
    />
  );
}

export default async function PegawaiPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  // Paritas kartu sync lama: hanya PPK/ADMIN_HR.
  const pegawai = session.user?.pegawai;
  const canSyncMenara = ["PPK", "ADMIN_HR"].includes(pegawai?.role ?? "");

  const raw = await searchParams;
  const first = (key: string) => {
    const value = raw[key];
    return typeof value === "string" ? value : value?.[0];
  };
  // Paritas pegawaiFilterSchema: search trim ≤100, status/jenisJabatan enum,
  // page ≥1. Input tidak valid di-fallback ke default (URL hanya di-set dari UI).
  const parsed = pegawaiFilterSchema.safeParse({
    search: first("q") || undefined,
    status: first("status") || undefined,
    jenisJabatan: first("jenisJabatan") || undefined,
    page: first("page") || undefined,
  });
  const q = parsed.success ? (parsed.data.search ?? "") : "";
  const status = parsed.success ? (parsed.data.status ?? "") : "";
  const jenisJabatan = parsed.success ? (parsed.data.jenisJabatan ?? "") : "";
  const page = parsed.success ? parsed.data.page : 1;

  // Paritas gate route: 403 → hook lama tanpa data → UI kosong. Di sini data
  // di-resolve server, cukup render klien dengan data kosong.
  if (!canAccessPegawai(session)) {
    return (
      <PegawaiClient
        pegawaiList={[]}
        total={0}
        totalPages={1}
        page={1}
        q=""
        status=""
        jenisJabatan=""
        canSyncMenara={canSyncMenara}
      />
    );
  }

  // Derive scope domain dari session — paritas route (fail-closed: session
  // tanpa pegawai → scope placeholder yang tidak menemukan apa pun).
  const scope = {
    pegawaiId: pegawai?.id ?? "__no_pegawai__",
    role: pegawai?.role ?? "",
    unitKerjaId: pegawai?.unitKerja?.id ?? null,
  };

  return (
    <Suspense key={`${q}|${status}|${jenisJabatan}|${page}`} fallback={<PegawaiSectionLoading />}>
      <PegawaiSection scope={scope} q={q} status={status} jenisJabatan={jenisJabatan} page={page} canSyncMenara={canSyncMenara} />
    </Suspense>
  );
}
