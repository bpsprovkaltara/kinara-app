"use client";

/**
 * Modul: Halaman: /kegiatan/[id]/bahan
 * Tanggung jawab: Mengelola Bahan satu kegiatan yang sudah tersimpan. Dibuka dari daftar
 *   /kegiatan atau dari detail proyek (`?dari=proyek`), dan kembali ke tempat asalnya.
 */

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { isAuditor } from "@/application/policies/role-policy";
import { KegiatanBahanPanel } from "@/presentation/components/kegiatan/kegiatan-bahan-panel";
import {
  FROM_PROYEK,
  kegiatanListQuery,
  readKegiatanListState,
} from "@/presentation/components/kegiatan/kegiatan-list-state";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/presentation/components/registry-ui/breadcrumb";
import { Button } from "@/presentation/components/registry-ui/button";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { PageHeader } from "@/presentation/components/shared/page-header";
import { PageSkeleton } from "@/presentation/components/shared/page-skeleton";
import { useKegiatan } from "@/presentation/hooks/use-kegiatan";

export default function KegiatanBahanPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { data: session, status: sessionStatus } = useSession();
  const { data: kegiatanRes, isLoading, isError } = useKegiatan(id);
  const kegiatan = kegiatanRes?.data;

  const listHref = `/kegiatan${kegiatanListQuery(readKegiatanListState(searchParams))}`;

  if (isLoading || sessionStatus === "loading") return <PageSkeleton variant="detail" />;

  if (isError || !kegiatan) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Kegiatan tidak ditemukan"
        description="Kegiatan mungkin sudah dihapus atau Anda tidak memiliki akses."
        className="py-12"
        action={
          <Button variant="outline" asChild>
            <Link href={listHref}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Kembali ke Kegiatan
            </Link>
          </Button>
        }
      />
    );
  }

  const proyek = kegiatan.proyek;
  const fromProyek = searchParams?.get("dari") === FROM_PROYEK;
  const proyekHref = `/proyek/${kegiatan.proyekId}?tab=kegiatan`;

  return (
    <div className="space-y-6">
      <Breadcrumb>
        <BreadcrumbList>
          {fromProyek ? (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/proyek">Proyek</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={proyekHref}>{proyek?.name ?? "Detail Proyek"}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
            </>
          ) : (
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href={listHref}>Kegiatan</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
          )}
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Bahan</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <PageHeader
        title={kegiatan.name}
        description={[kegiatan.code, proyek?.name].filter(Boolean).join(" · ")}
      >
        <Button variant="outline" size="sm" asChild>
          <Link href={fromProyek ? proyekHref : listHref}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {fromProyek ? "Kembali ke Proyek" : "Kembali ke Kegiatan"}
          </Link>
        </Button>
      </PageHeader>

      <KegiatanBahanPanel kegiatanId={id} readOnly={isAuditor(session)} />
    </div>
  );
}
