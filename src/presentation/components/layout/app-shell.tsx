"use client";


/**
 * Modul: Komponen: app-shell.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileSidebar } from "./mobile-sidebar";
import { GlobalSearchDialog } from "./global-search-dialog";

interface AppShellProps {
  children: React.ReactNode;
}

/** Komponen: AppShell. */
export function AppShell({ children }: AppShellProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const pathname = usePathname() || "";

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
