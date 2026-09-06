/**
 * Modul: Halaman: /proyek/[id]
 * Tanggung jawab: Server Component — detail proyek via
 * `findDetailByIdInScope` (paritas route GET /api/v1/proyek/[id], scope
 * fail-closed), RK Anggota (DTO paritas route) dan kegiatan proyek via
 * composition; interaksi/dialog mutasi tetap di komponen klien (migrasi 016
 * Task 7).
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Loader2, AlertTriangle, ArrowLeft } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveProyekRepository } from "@/application/composition/proyek";
import { resolveListRKAnggotaUseCase } from "@/application/composition/rk-anggota";
import { resolveListKegiatanUseCase } from "@/application/composition/kegiatan";
import { RKAnggotaListQuerySchema } from "@/shared/validations/rk-anggota.validation";
import { KegiatanListQuerySchema } from "@/shared/validations/kegiatan.validation";
import { toRKAnggotaListItemDto } from "@/app/api/v1/rk-anggota/rk-anggota-list.dto";
import { Button } from "@/presentation/components/ui/button";
import { ProyekDetailClient } from "@/presentation/components/proyek/proyek-detail-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pickParam(raw: Record<string, string | string[] | undefined>, key: string): string {
  const v = raw[key];
  return typeof v === "string" ? v : "";
}

function ProyekSectionLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}

/** Paritas UI error lama: proyek tidak ditemukan / di luar scope akses. */
function ProyekNotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-24">
      <AlertTriangle className="h-8 w-8 text-red-400 mb-3" />
      <p className="text-sm text-red-600 mb-4">Proyek tidak ditemukan</p>
      <Button variant="outline" asChild>
        <Link href="/proyek">
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Daftar
        </Link>
      </Button>
    </div>
  );
}

async function ProyekSection({
  id,
  initialTab,
}: {
  id: string;
  initialTab: string;
}) {
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  // Scope domain fail-closed: session tanpa pegawai → tidak menemukan apa pun
  // (paritas route GET /api/v1/proyek/[id]).
  const pegawai = session.user?.pegawai;
  const scope = {
    pegawaiId: pegawai?.id ?? "__no_pegawai__",
    role: pegawai?.role ?? "",
    unitKerjaId: pegawai?.unitKerja?.id ?? null,
  };

  const repository = resolveProyekRepository();
  const view = await repository.findDetailByIdInScope(id, scope);
  if (!view) {
    return <ProyekNotFound />;
  }

  // RK Anggota proyek — paritas hook lama useRKAnggotaList({ proyekId: id }):
  // parse schema dengan default halaman/limit yang sama dengan route.
  const rq = RKAnggotaListQuerySchema.parse({ proyekId: id });
  const rkResult = unwrap(
    await resolveListRKAnggotaUseCase().execute({
      filters: {
        proyekId: rq.proyekId,
        anggotaPegawaiId: rq.pegawaiId,
        timId: rq.timId,
        search: rq.search,
        status: rq.status,
        page: rq.page,
        limit: rq.limit,
        scope,
      },
    }),
  );

  // Kegiatan proyek — paritas hook lama useKegiatanList({ proyekId: id }).
  const kq = KegiatanListQuerySchema.parse({ proyekId: id });
  const kegiatanResult = unwrap(
    await resolveListKegiatanUseCase().execute({
      filters: { proyekId: kq.proyekId, timId: kq.timId, search: kq.search, page: kq.page, limit: kq.limit, scope },
    }),
  );

  // Petakan entity ke DTO — shape identik dengan route /api/v1/rk-anggota.
  const rkAnggotaList = rkResult.data.map((entity) => {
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
  });
  const kegiatanList = kegiatanResult.data.map((k) => k.toJSON());

  // JSON round-trip: Date → ISO string, identik dengan respons API JSON.
  const proyekDto = JSON.parse(JSON.stringify(view)) as any;
  const rkAnggotaDto = JSON.parse(JSON.stringify(rkAnggotaList)) as any[];
  const kegiatanDto = JSON.parse(JSON.stringify(kegiatanList)) as any[];

  return (
    <ProyekDetailClient
      id={id}
      initialTab={initialTab}
      proyek={proyekDto}
      rkAnggotaList={rkAnggotaDto}
      kegiatanList={kegiatanDto}
    />
  );
}

export default async function ProyekDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const raw = await searchParams;

  return (
    <Suspense key={id} fallback={<ProyekSectionLoading />}>
      <ProyekSection id={id} initialTab={pickParam(raw, "tab")} />
    </Suspense>
  );
}
