/**
 * Modul: Halaman: /tim
 * Tanggung jawab: Server Component — resolve daftar tim via composition
 * (paritas route /api/v1/tim: schema list + `getScopedTimFilters`), filter
 * search/status dan paginasi via searchParams, gate admin (PPK/ADMIN_HR) dari
 * session; interaksi dan dialog mutasi tetap di komponen klien (migrasi 016
 * Task 7).
 */

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { buildPaginationMeta } from "@/shared/utils/pagination";
import { getScopedTimFilters, isAdminOrHR } from "@/application/policies/role-policy";
import { resolveListTimUseCase } from "@/application/composition/tim";
import { TimListQuerySchema } from "@/shared/validations/tim.validation";
import { TimClient } from "@/presentation/components/tim/tim-client";

const PAGE_LIMIT = 20;
const VALID_STATUS = new Set(["all", "active", "inactive"]);

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pickParam(raw: Record<string, string | string[] | undefined>, key: string): string {
  const v = raw[key];
  return typeof v === "string" ? v : "";
}

function TimSectionLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}

async function TimSection({
  q,
  status,
  page,
}: {
  q: string;
  status: string;
  page: string;
}) {
  const session = await getSafeSession();
  if (!session) {
    redirect("/login");
  }

  const isActive =
    status === "active" ? true : status === "inactive" ? false : undefined;

  // Paritas parse route: input tidak valid → fallback default (tanpa filter).
  const parsed = TimListQuerySchema.safeParse({
    search: q || undefined,
    isActive,
    page: page || undefined,
    limit: PAGE_LIMIT,
  });
  const tq = parsed.success
    ? parsed.data
    : TimListQuerySchema.parse({ limit: PAGE_LIMIT });

  const result = unwrap(
    await resolveListTimUseCase().execute({
      filters: {
        name: tq.search,
        ketuaPegawaiId: tq.ketuaPegawaiId,
        isActive: tq.isActive,
        page: tq.page,
        limit: tq.limit,
        ...getScopedTimFilters(session),
      },
    }),
  );

  const timList = result.data.map((t) => t.toJSON());
  // JSON round-trip: Date → ISO string, identik dengan respons API JSON.
  const timDto = JSON.parse(JSON.stringify(timList)) as any[];

  const pagination = buildPaginationMeta({
    page: tq.page,
    limit: tq.limit,
    total: result.total,
  });

  // Hanya PPK dan ADMIN_HR yang boleh membuat, mengubah, atau menghapus tim.
  return (
    <TimClient
      q={q}
      status={VALID_STATUS.has(status) ? status : "all"}
      page={pagination.page}
      timList={timDto}
      total={result.total}
      totalPages={pagination.totalPages}
      isAdminUser={isAdminOrHR(session)}
    />
  );
}

export default async function TimPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const raw = await searchParams;

  return (
    <Suspense
      key={[pickParam(raw, "q"), pickParam(raw, "status"), pickParam(raw, "page")].join("|")}
      fallback={<TimSectionLoading />}
    >
      <TimSection
        q={pickParam(raw, "q")}
        status={pickParam(raw, "status")}
        page={pickParam(raw, "page")}
      />
    </Suspense>
  );
}
