/**
 * Modul: Halaman: /task
 * Tanggung jawab: Server Component — resolve daftar aktivitas (DTO paritas
 * route /api/v1/aktivitas), tim (scoped filters), kegiatan, siklus penugasan
 * (gating akses tim), dan RK Anggota (hanya untuk view kanban/kalender) via
 * composition; filter/view/paginasi via searchParams; interaksi tetap di
 * komponen klien (migrasi 016 Task 7).
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { getPegawaiIdFromSession } from "@/interface-adapters/http/session";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { buildPaginationMeta } from "@/shared/utils/pagination";
import { getScopedTimFilters, isAdminOrHR } from "@/application/policies/role-policy";
import { getAccessibleSiklusTimIds } from "@/application/composition/policies";
import { resolveListAktivitasUseCase } from "@/application/composition/aktivitas";
import { resolveListTimUseCase } from "@/application/composition/tim";
import { resolveListKegiatanUseCase } from "@/application/composition/kegiatan";
import { resolveListRKAnggotaUseCase } from "@/application/composition/rk-anggota";
import { resolveListSiklusPenugasanUseCase } from "@/application/composition/siklus-penugasan";
import {
  AktivitasListQuerySchema,
} from "@/shared/validations/aktivitas.validation";
import { TimListQuerySchema } from "@/shared/validations/tim.validation";
import { KegiatanListQuerySchema } from "@/shared/validations/kegiatan.validation";
import { RKAnggotaListQuerySchema } from "@/shared/validations/rk-anggota.validation";
import { listSiklusSchema } from "@/shared/validations/siklus-penugasan.validation";
import { toAktivitasListItemDto } from "@/app/api/v1/aktivitas/aktivitas-list.dto";
import { toRKAnggotaListItemDto } from "@/app/api/v1/rk-anggota/rk-anggota-list.dto";
import { TaskClient } from "@/presentation/components/task/task-client";

const PAGE_LIMIT = 20;
const VALID_VIEWS = new Set(["table", "kanban", "calendar"]);

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pickParam(raw: Record<string, string | string[] | undefined>, key: string): string {
  const v = raw[key];
  return typeof v === "string" ? v : "";
}

function TaskSectionLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}

async function TaskSection({
  view,
  q,
  status,
  kegiatan,
  tim,
  siklus,
  page,
}: {
  view: "table" | "kanban" | "calendar";
  q: string;
  status: string;
  kegiatan: string;
  tim: string;
  siklus: string;
  page: string;
}) {
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  const pegawai = session.user?.pegawai;
  const pegawaiId = pegawai?.id;

  // Paritas parse route: input tidak valid → fallback default (tanpa filter).
  const aktivitasQuery = AktivitasListQuerySchema.safeParse({
    kegiatanId: kegiatan || undefined,
    pegawaiId: pegawaiId ?? undefined,
    timId: tim || undefined,
    siklusId: siklus || undefined,
    status: status || undefined,
    search: q || undefined,
    page: page || undefined,
    limit: PAGE_LIMIT,
  });
  const af = aktivitasQuery.success
    ? aktivitasQuery.data
    : AktivitasListQuerySchema.parse({ pegawaiId: pegawaiId ?? undefined, limit: PAGE_LIMIT });

  // Scope fail-closed: session tanpa pegawai → placeholder yang tidak menemukan apa pun.
  const scope = {
    pegawaiId: pegawai?.id ?? "__no_pegawai__",
    role: pegawai?.role ?? "",
    unitKerjaId: pegawai?.unitKerja?.id ?? null,
  };

  // Paritas hook lama: aktivitas & tim hanya diambil bila pegawai ada di session.
  const aktivitasResult = pegawaiId
    ? unwrap(
        await resolveListAktivitasUseCase().execute({
          filters: {
            rkAnggotaId: af.rkAnggotaId,
            kegiatanId: af.kegiatanId,
            pegawaiId: af.pegawaiId,
            timId: af.timId,
            siklusId: af.siklusId,
            status: af.status,
            search: af.search,
            page: af.page,
            limit: af.limit,
            scope,
          },
        }),
      )
    : { data: [], total: 0 };

  const timQuery = TimListQuerySchema.parse({ page: 1, limit: 100 });
  const timResult = pegawaiId
    ? unwrap(
        await resolveListTimUseCase().execute({
          filters: {
            name: timQuery.search,
            ketuaPegawaiId: timQuery.ketuaPegawaiId,
            isActive: timQuery.isActive,
            page: timQuery.page,
            limit: timQuery.limit,
            ...getScopedTimFilters(session),
          },
        }),
      )
    : { data: [] };

  const kq = KegiatanListQuerySchema.parse({ page: 1, limit: 100 });
  const kegiatanResult = unwrap(
    await resolveListKegiatanUseCase().execute({
      filters: { proyekId: kq.proyekId, timId: kq.timId, search: kq.search, page: kq.page, limit: kq.limit, scope },
    }),
  );

  // Siklus: paritas gating route — non-admin/HR dibatasi tim yang diikuti;
  // kegagalan (401/403 hook lama) dipetakan ke daftar kosong.
  let siklusList: unknown[] = [];
  try {
    const siklusPegawaiId = getPegawaiIdFromSession(session);
    if (siklusPegawaiId) {
      const sq = listSiklusSchema.safeParse({ timId: tim || undefined });
      if (sq.success) {
        const filters = { ...sq.data };
        let skipFetch = false;
        if (!isAdminOrHR(session)) {
          const requestedTimIds = [
            ...(filters.timId ? [filters.timId] : []),
            ...(filters.timIds ?? []),
          ];
          const accessibleTimIds = await getAccessibleSiklusTimIds(
            siklusPegawaiId,
            requestedTimIds,
          );
          if (requestedTimIds.length > 0) {
            // 403 route → hook error → list kosong di UI lama.
            const accessible = new Set(accessibleTimIds);
            if (requestedTimIds.some((timId) => !accessible.has(timId))) {
              skipFetch = true;
            }
          } else if (accessibleTimIds.length === 0) {
            skipFetch = true;
          } else {
            filters.timIds = accessibleTimIds;
          }
        }
        if (!skipFetch) {
          const result = unwrap(await resolveListSiklusPenugasanUseCase().execute(filters));
          siklusList = result.data.map((s) => s.toJSON());
        }
      }
    }
  } catch {
    siklusList = [];
  }

  // RK Anggota hanya untuk view kanban/kalender (paritas enabled hook lama).
  let rkAnggotaList: unknown[] = [];
  if (view === "kanban" || view === "calendar") {
    const rq = RKAnggotaListQuerySchema.parse({});
    const result = unwrap(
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
    rkAnggotaList = result.data.map((entity) => {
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
  }

  // Petakan setiap entity ke DTO — shape identik dengan route /api/v1/aktivitas.
  const aktivitasList = aktivitasResult.data.map((entity) => {
    const props = entity.toJSON();
    return toAktivitasListItemDto({
      id: props.id,
      rkAnggotaId: props.rkAnggotaId,
      kegiatanId: props.kegiatanId ?? null,
      siklusId: props.siklusId ?? null,
      kategoriPekerjaanId: props.kategoriPekerjaanId ?? null,
      code: props.code,
      name: props.name,
      description: props.description ?? null,
      status: props.status,
      origin: props.origin ?? "TOP_DOWN",
      approvalStatus: props.approvalStatus ?? null,
      tipePeriode: props.tipePeriode ?? "PERIODIK",
      output: props.output ?? null,
      jumlahTarget: props.jumlahTarget ?? null,
      satuanTarget: props.satuanTarget ?? null,
      buktiUrl: props.buktiUrl ?? null,
      buktiFilePath: props.buktiFilePath ?? null,
      startDate: props.startDate ?? null,
      dueDate: props.dueDate ?? null,
      completedAt: props.completedAt ?? null,
      rentangNilai: props.rentangNilai ?? null,
      dinilaiById: props.dinilaiById ?? null,
      dinilaiAt: props.dinilaiAt ?? null,
      sortOrder: props.sortOrder,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      rkAnggota: {
        id: props.rkAnggota?.id ?? "",
        code: props.rkAnggota?.code ?? "",
        name: props.rkAnggota?.name ?? "",
        proyekId: props.rkAnggota?.proyekId ?? "",
        anggota: (props.rkAnggota?.anggota ?? []).map((a) => ({
          pegawaiId: a.pegawaiId,
          pegawai: a.pegawai,
        })),
        proyek: props.rkAnggota?.proyek ?? null,
      },
      kegiatan: props.kegiatan
        ? {
            id: props.kegiatan.id,
            code: props.kegiatan.code,
            name: props.kegiatan.name,
            proyekId: props.kegiatan.proyekId,
          }
        : null,
    });
  });

  const timList = timResult.data.map((t) => t.toJSON());
  const kegiatanList = kegiatanResult.data.map((k) => k.toJSON());

  // JSON round-trip: Date → ISO string, identik dengan respons API JSON.
  const aktivitasDto = JSON.parse(JSON.stringify(aktivitasList)) as any[];
  const timDto = JSON.parse(JSON.stringify(timList)) as any[];
  const kegiatanDto = JSON.parse(JSON.stringify(kegiatanList)) as any[];
  const siklusDto = JSON.parse(JSON.stringify(siklusList)) as any[];
  const rkAnggotaDto = JSON.parse(JSON.stringify(rkAnggotaList)) as any[];

  // Ketua tim = pegawai adalah ketua di salah satu tim yang terlihat (paritas memo lama).
  const isKetuaTim = !!pegawaiId && timDto.some((t: any) =>
    t.anggota?.some((a: any) => a.pegawai?.id === pegawaiId && a.isKetua),
  );

  const pagination = buildPaginationMeta({
    page: af.page,
    limit: PAGE_LIMIT,
    total: aktivitasResult.total,
  });

  return (
    <TaskClient
      view={view}
      q={q}
      status={status}
      kegiatan={kegiatan}
      tim={tim}
      siklus={siklus}
      page={pagination.page}
      aktivitasList={aktivitasDto}
      total={aktivitasResult.total}
      totalPages={pagination.totalPages}
      timList={timDto}
      kegiatanList={kegiatanDto}
      siklusList={siklusDto}
      rkAnggotaList={rkAnggotaDto}
      pegawaiId={pegawaiId}
      isKetuaTim={isKetuaTim}
    />
  );
}

export default async function TaskPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const raw = await searchParams;
  const viewParam = pickParam(raw, "view");
  const view = VALID_VIEWS.has(viewParam)
    ? (viewParam as "table" | "kanban" | "calendar")
    : "table";

  return (
    <Suspense
      key={[view, pickParam(raw, "q"), pickParam(raw, "status"), pickParam(raw, "kegiatan"), pickParam(raw, "tim"), pickParam(raw, "siklus"), pickParam(raw, "page")].join("|")}
      fallback={<TaskSectionLoading />}
    >
      <TaskSection
        view={view}
        q={pickParam(raw, "q")}
        status={pickParam(raw, "status")}
        kegiatan={pickParam(raw, "kegiatan")}
        tim={pickParam(raw, "tim")}
        siklus={pickParam(raw, "siklus")}
        page={pickParam(raw, "page")}
      />
    </Suspense>
  );
}
