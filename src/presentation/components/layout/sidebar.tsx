"use client";


/**
 * Modul: Komponen: sidebar.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Target,
  CheckCircle2,
  FileText,
  FolderKanban,
  ListTodo,
  Users2,
  Building2,
  LogOut,
  UserCog,
  FileEdit,
  TrendingUp,
  ClipboardList,
  Paperclip,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  BarChart3,
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { cn } from "@/shared/utils/cn";
import { ScrollArea } from "@/presentation/components/registry-ui/scroll-area";
import { useMemo, useState, useEffect } from "react";
import { useIsKetuaTim } from "@/presentation/hooks/use-anggota-tim";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/registry-ui/tooltip";
import { Skeleton } from "@/presentation/components/registry-ui/skeleton";

// Helper function to build navigation based on roles
function buildNavGroups(role: string | undefined, isKetuaTim: boolean) {
  const groups = [];

  const isPPK = role === "PPK";
  const isAtasan = role === "ATASAN";
  const isAdminHR = role === "ADMIN_HR";

  groups.push({
    label: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  });


  if (isPPK || isAtasan || isAdminHR || isKetuaTim) {
    const perencanaanItems = [];

    // Ketua tim perlu melihat IKU yang menjadi konteks RK Ketua dan proyeknya.
    if (isPPK || isKetuaTim) {
      perencanaanItems.push({ href: "/iku", label: "IKU", icon: Target });
    }

    
    perencanaanItems.push(
      { href: "/tim", label: "Tim", icon: Users2 },
      { href: "/rk-ketua", label: "RK Ketua", icon: FileText },
      { href: "/proyek", label: "Proyek", icon: FolderKanban },
      {
        href: "/rencana-kinerja",
        label: "Rencana Kinerja",
        icon: CheckCircle2,
      }
    );

    groups.push({
      label: "Perencanaan",
      items: perencanaanItems,
    });
  }


  groups.push({
    label: "Pelaksanaan",
    items: [
      { href: "/rk-anggota", label: "RK Anggota", icon: FileEdit },
      { href: "/kegiatan", label: "Kegiatan", icon: ClipboardList },
      { href: "/bahan", label: "Bahan", icon: Paperclip },
    ],
  });

  // Grup "Aktivitas Saya": tampilkan "Delegasi Tugas" hanya untuk ketua tim
  groups.push({
    label: "Aktivitas Saya",
    items: [
      ...(isKetuaTim
        ? [{ href: "/delegasi-tugas", label: "Delegasi Tugas", icon: UserPlus }]
        : []),
      { href: "/task", label: "Aktivitas Saya", icon: ListTodo },
    ],
  });

  if (isPPK || isAtasan || isAdminHR || isKetuaTim) {
    groups.push({
      label: "Monitoring",
      items: [
        ...(isPPK || isAtasan || isAdminHR ? [{ href: "/capaian", label: "Capaian", icon: TrendingUp }] : []),
        { href: "/laporan-bulanan", label: "Laporan Bulanan", icon: BarChart3 },
      ],
    });
  }

  if (isPPK || isAdminHR) {
    groups.push({
      label: "Admin",
      items: [{ href: "/pegawai", label: "Pegawai", icon: UserCog }],
    });
  }

  return groups;
}

/** Komponen: Sidebar. */
export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();

  const role = session?.user?.pegawai?.role;
  const { isKetuaTim, isKetuaTimPending } = useIsKetuaTim();

  const navGroups = useMemo(() => buildNavGroups(role, isKetuaTim), [role, isKetuaTim]);

  const initials = session?.user?.name
    ? session.user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .substring(0, 2)
        .toUpperCase()
    : "??";

  const [isExpanded, setIsExpanded] = useState(true);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("sidebarExpanded");
    if (stored !== null) {
      setIsExpanded(stored === "true");
    }
    const timer = setTimeout(() => setIsMounted(true), 50);
    return () => clearTimeout(timer);
  }, []);

  const toggleSidebar = () => {
    const nextState = !isExpanded;
    setIsExpanded(nextState);
    localStorage.setItem("sidebarExpanded", String(nextState));
  };

  return (
    <TooltipProvider delayDuration={0}>
    {/* Wrapper: sticky + full-height, relative so button can anchor to it */}
    <div
      className={cn(
        "hidden lg:flex shrink-0 sticky top-0 self-start h-screen z-30 relative",
        isMounted ? "transition-all duration-300" : "",
        isExpanded ? "w-[260px]" : "w-[80px]"
      )}
    >
      {/* Floating Toggle Button — fixed position so no overflow context can clip it */}
      <button
        onClick={toggleSidebar}
        style={{ left: isExpanded ? "248px" : "68px" }}
        className={cn(
          "fixed top-[18px] z-[100] flex h-7 w-7 items-center justify-center rounded-full bg-amber-600 text-white shadow-lg shadow-amber-900/30 ring-2 ring-white hover:bg-amber-500 hover:scale-110 hover:shadow-amber-900/40 active:scale-95 focus:outline-none",
          isMounted ? "transition-[left] duration-300 animate-pulse-once" : ""
        )}
        aria-label={isExpanded ? "Collapse Sidebar" : "Expand Sidebar"}
      >
        {isExpanded ? (
          <ChevronLeft className="h-3.5 w-3.5" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5" />
        )}
      </button>

      <aside className="flex w-full bg-navy-950 flex-col h-full overflow-hidden">

      {/* Logo */}
      <div className={cn("p-6 pb-4 flex items-center", isExpanded ? "justify-start" : "justify-center")}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 shrink-0 rounded-lg bg-amber-600 flex items-center justify-center">
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3 4h14M3 8h10M3 12h14M3 16h8"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          {isExpanded && (
            <div className="overflow-hidden whitespace-nowrap">
              <span className="text-white font-bold text-lg tracking-tight">
                Kinara
              </span>
              <p className="text-navy-400 text-[11px] leading-tight">
                Capaian Kinerja Pegawai
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Unit Kerja Info */}
      <div className="px-4 mb-4">
        <div
          className={cn(
            "w-full flex items-center gap-2 py-2 rounded-lg bg-navy-900/60 text-sm text-navy-200 transition-all",
            isExpanded ? "px-3" : "justify-center px-0"
          )}
          title={!isExpanded ? session?.user?.pegawai?.unitKerja?.name || "Unit Kerja" : undefined}
        >
          <Building2 className="h-4 w-4 text-navy-400 shrink-0" />
          {isExpanded && (
            <span className="truncate">
              {session?.user?.pegawai?.unitKerja?.name || "Unit Kerja"}
            </span>
          )}
        </div>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 min-h-0 px-3">
        <nav className="space-y-6 pb-2" aria-label="Menu utama">
          {isKetuaTimPending ? (
            Array.from({ length: 4 }).map((_, groupIndex) => (
              <div key={groupIndex}>
                {isExpanded ? (
                  <Skeleton className="h-3 w-20 mx-3 mb-2 bg-white/10" />
                ) : (
                  <div className="h-4" />
                )}
                <div className="space-y-1">
                  {Array.from({ length: groupIndex === 1 ? 5 : 3 }).map((__, itemIndex) => (
                    <div
                      key={itemIndex}
                      className={cn(
                        "flex items-center gap-3 py-2.5 rounded-lg",
                        isExpanded ? "px-4" : "justify-center px-0",
                      )}
                    >
                      <Skeleton className="h-[18px] w-[18px] rounded bg-white/10" />
                      {isExpanded && <Skeleton className="h-4 w-28 bg-white/10" />}
                    </div>
                  ))}
                </div>
              </div>
            ))
          ) : (
            navGroups.map((group) => (
            <div key={group.label}>
              {isExpanded ? (
                <p className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wider text-navy-600">
                  {group.label}
                </p>
              ) : (
                <div className="h-4" />
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/dashboard" &&
                      pathname.startsWith(item.href));
                  
                  const linkContent = (
                    <Link
                      href={item.href}
                      className={cn(
                        "relative flex items-center gap-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                        isExpanded ? "px-4" : "justify-center px-0",
                        isActive
                          ? "text-white bg-white/10"
                          : "text-navy-300 hover:text-navy-100 hover:bg-white/[0.06]"
                      )}
                      aria-current={isActive ? "page" : undefined}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-amber-600" />
                      )}
                      <item.icon className="h-[18px] w-[18px] shrink-0" />
                      {isExpanded && <span>{item.label}</span>}
                    </Link>
                  );

                  if (!isExpanded) {
                    return (
                      <Tooltip key={item.href}>
                        <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                        <TooltipContent side="right" className="bg-navy-800 text-white border-navy-700">
                          {item.label}
                        </TooltipContent>
                      </Tooltip>
                    );
                  }

                  return <div key={item.href}>{linkContent}</div>;
                })}
              </div>
            </div>
            ))
          )}
        </nav>
      </ScrollArea>

      {/* User */}
      <div className="p-4 border-t border-navy-900">
        <div
          className={cn(
            "flex items-center gap-3 py-2",
            isExpanded ? "px-2" : "flex-col px-0 justify-center"
          )}
        >
          <div className="w-8 h-8 shrink-0 rounded-full bg-amber-600/20 flex items-center justify-center text-amber-500 text-sm font-semibold">
            {initials}
          </div>
          {isExpanded && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-navy-100 truncate">
                {session?.user?.name || "Loading..."}
              </p>
              <p className="text-[11px] text-navy-500 truncate">
                {session?.user?.pegawai?.jabatan || ""}
              </p>
            </div>
          )}
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="p-1.5 shrink-0 rounded-lg hover:bg-navy-900/60 text-navy-500 hover:text-navy-300 transition-colors"
            aria-label="Keluar"
            title={!isExpanded ? "Keluar" : undefined}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
      </aside>
    </div>
    </TooltipProvider>
  );
}
