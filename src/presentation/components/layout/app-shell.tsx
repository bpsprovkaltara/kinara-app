"use client";


/**
 * Modul: Komponen: app-shell.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileSidebar } from "./mobile-sidebar";
import { GlobalSearchDialog } from "./global-search-dialog";
import { Skeleton } from "@/presentation/components/registry-ui/skeleton";

interface AppShellProps {
  children: React.ReactNode;
}

function AppShellSkeleton() {
  return (
    <div className="flex h-screen overflow-hidden bg-warm-50">
      <aside className="hidden lg:flex w-[260px] shrink-0 flex-col bg-navy-950 h-full overflow-hidden">
        <div className="p-6 pb-4 flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-lg bg-white/10" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-24 bg-white/10" />
            <Skeleton className="h-3 w-32 bg-white/10" />
          </div>
        </div>

        <div className="px-4 mb-4">
          <Skeleton className="h-10 w-full rounded-lg bg-white/10" />
        </div>

        <div className="flex-1 px-3 space-y-6 overflow-hidden">
          {Array.from({ length: 5 }).map((_, groupIndex) => (
            <div key={groupIndex} className="space-y-2">
              <Skeleton className="h-3 w-20 ml-3 bg-white/10" />
              {Array.from({ length: groupIndex === 1 ? 5 : 3 }).map((_, itemIndex) => (
                <div key={itemIndex} className="flex items-center gap-3 px-4 py-2.5 rounded-lg">
                  <Skeleton className="h-[18px] w-[18px] rounded bg-white/10" />
                  <Skeleton className="h-4 w-28 bg-white/10" />
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-navy-900">
          <div className="flex items-center gap-3 px-2 py-2">
            <Skeleton className="h-8 w-8 rounded-full bg-white/10" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-4 w-28 bg-white/10" />
              <Skeleton className="h-3 w-20 bg-white/10" />
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="sticky top-0 z-20 bg-warm-50/80 backdrop-blur-md border-b border-warm-200">
          <div className="flex items-center justify-between px-6 lg:px-8 h-16">
            <div className="flex items-center gap-4">
              <Skeleton className="h-9 w-9 rounded-lg lg:hidden" />
              <div className="space-y-2">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-3 w-56 hidden sm:block" />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="hidden sm:block h-9 w-44 rounded-lg" />
              <Skeleton className="h-9 w-9 rounded-lg" />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-6 lg:px-8 py-6 lg:py-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="rounded-xl border border-warm-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-10 w-10 rounded-lg" />
                </div>
                <Skeleton className="h-8 w-20" />
                <Skeleton className="h-3 w-32" />
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-warm-200 bg-white p-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <Skeleton className="h-10 w-full sm:w-72 rounded-lg" />
              <Skeleton className="h-10 w-36 rounded-lg" />
              <Skeleton className="h-10 w-32 rounded-lg sm:ml-auto" />
            </div>
          </div>

          <div className="rounded-xl border border-warm-200 bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-warm-100 bg-warm-50">
              <div className="flex gap-6">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton key={index} className="h-4 w-20" />
                ))}
              </div>
            </div>
            <div className="divide-y divide-warm-100">
              {Array.from({ length: 7 }).map((_, index) => (
                <div key={index} className="flex items-center gap-4 px-6 py-4">
                  <Skeleton className="h-8 w-16 rounded-md" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="hidden md:block h-6 w-24 rounded-full" />
                  <Skeleton className="h-8 w-16 rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

/** Komponen: AppShell. */
export function AppShell({ children }: AppShellProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const pathname = usePathname() || "";
  const { status } = useSession();

  if (status === "loading") {
    return <AppShellSkeleton />;
  }

  let title = "Kinara";
  let description = "";

  if (pathname.startsWith('/dashboard')) {
    title = "Dashboard";
    description = "Ringkasan kinerja dan aktivitas Anda";
  } else if (pathname.startsWith('/kegiatan')) {
    title = "Kegiatan";
    description = "Daftar kegiatan proyek";
  } else if (pathname.startsWith('/iku')) {
    title = "IKU";
    description = "Indikator Kinerja Utama";
  } else if (pathname.startsWith('/proyek')) {
    if (pathname === '/proyek') {
      title = "Proyek";
      description = "Daftar proyek kinerja aktif";
    } else {
      title = "Detail Proyek";
      description = "Informasi detail, anggota, dan aktivitas proyek";
    }
  } else if (pathname.startsWith('/rencana-kinerja')) {
    title = "Rencana Kinerja";
    description = "Kelola target sasaran dan rencana kerja tahunan";
  } else if (pathname.startsWith('/rk-anggota')) {
    title = "RK Anggota";
    description = "Kelola Rencana Kinerja Anggota";
  } else if (pathname.startsWith('/rk-ketua')) {
    title = "RK Ketua";
    description = "Rencana Kinerja Ketua Tim";
  } else if (pathname.startsWith('/task')) {
    title = "Aktivitas";
    description = "Kelola aktivitas kerja Anda";
  } else if (pathname.startsWith('/tim')) {
    title = "Manajemen Tim";
    description = "Kelola tim kerja dan anggota tim";
  } else if (pathname.startsWith('/pegawai')) {
    if (pathname === '/pegawai') {
      title = "Pegawai";
      description = "Database pegawai organisasi";
    } else {
      title = "Detail Pegawai";
      description = "Informasi detail profil dan kinerja pegawai";
    }
  } else if (pathname.startsWith('/bahan')) {
    title = "Bahan";
    description = "Materi referensi unit kerja";
  } else if (pathname.startsWith('/capaian')) {
    title = "Capaian Kinerja";
    description = "Pantau dan evaluasi capaian kinerja organisasi dan pegawai";
  }

  return (
    <div className="flex h-screen overflow-hidden bg-warm-50">
      <Sidebar />
      <MobileSidebar
        open={mobileSidebarOpen}
        onOpenChange={setMobileSidebarOpen}
      />
      <GlobalSearchDialog />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          title={title}
          description={description}
          onMenuClick={() => setMobileSidebarOpen(true)}
        />

        <main className="flex-1 overflow-y-auto px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
