"use client";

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
  TrendingUp,
  Building2,
  LogOut,
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { cn } from "@/shared/utils/cn";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/presentation/components/ui/sheet";
import { ScrollArea } from "@/presentation/components/ui/scroll-area";

const navGroups = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Perencanaan",
    items: [
      { href: "/rk-jpt", label: "RK JPT", icon: Target },
      { href: "/iki-jpt", label: "IKI JPT", icon: Target },
      { href: "/rk-ketua", label: "RK Ketua", icon: FileText },
      { href: "/rencana-kinerja", label: "Rencana Kinerja", icon: CheckCircle2 },
      { href: "/proyek", label: "Proyek", icon: FolderKanban },
    ],
  },
  {
    label: "Pelaksanaan",
    items: [
      { href: "/task", label: "Task", icon: ListTodo },
      { href: "/tim", label: "Tim", icon: Users2 },
    ],
  },
  {
    label: "Monitoring",
    items: [
      { href: "/capaian", label: "Capaian", icon: TrendingUp },
    ],
  },
];

interface MobileSidebarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileSidebar({ open, onOpenChange }: MobileSidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const initials = session?.user?.name
    ? session.user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .substring(0, 2)
        .toUpperCase()
    : "??";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[260px] bg-navy-950 border-navy-900 p-0">
        <SheetHeader className="p-6 pb-4">
          <SheetTitle className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-600 flex items-center justify-center">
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
            <div>
              <span className="text-white font-bold text-lg tracking-tight">
                CaKEP
              </span>
              <p className="text-navy-400 text-[11px] leading-tight font-normal">
                Capaian Kinerja Pegawai
              </p>
            </div>
          </SheetTitle>
        </SheetHeader>

        {/* Unit Kerja Info */}
        <div className="px-4 mb-4">
          <div className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-navy-900/60 text-sm text-navy-200">
            <Building2 className="h-4 w-4 text-navy-400 shrink-0" />
            <span className="truncate">
              {session?.user?.pegawai?.unitKerja?.name || "Unit Kerja"}
            </span>
          </div>
        </div>

        <ScrollArea className="flex-1 px-3">
          <nav className="space-y-6" aria-label="Menu utama">
            {navGroups.map((group) => (
              <div key={group.label}>
                <p className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wider text-navy-600">
                  {group.label}
                </p>
                {group.items.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/dashboard" &&
                      pathname.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => onOpenChange(false)}
                      className={cn(
                        "relative flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors",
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
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </ScrollArea>

        {/* User */}
        <div className="p-4 border-t border-navy-900 mt-auto">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="w-8 h-8 rounded-full bg-amber-600/20 flex items-center justify-center text-amber-500 text-sm font-semibold">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-navy-100 truncate">
                {session?.user?.name || "Loading..."}
              </p>
              <p className="text-[11px] text-navy-500 truncate">
                {session?.user?.pegawai?.jabatan || ""}
              </p>
            </div>
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="p-1.5 rounded-lg hover:bg-navy-900/60 text-navy-500 hover:text-navy-300 transition-colors"
              aria-label="Keluar"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
