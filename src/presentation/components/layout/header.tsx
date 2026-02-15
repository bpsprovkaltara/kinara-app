"use client";

import { Search, Bell, Menu } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";

interface HeaderProps {
  title: string;
  description?: string;
  onMenuClick?: () => void;
}

export function Header({ title, description, onMenuClick }: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 bg-warm-50/80 backdrop-blur-md border-b border-warm-200">
      <div className="flex items-center justify-between px-6 lg:px-8 h-16">
        <div className="flex items-center gap-4">
          {/* Mobile menu button */}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden -ml-2"
            onClick={onMenuClick}
            aria-label="Buka menu navigasi"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold text-navy-900">{title}</h1>
            {description && (
              <p className="text-sm text-navy-500 hidden sm:block">
                {description}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Search */}
          <button className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-lg bg-warm-100 hover:bg-warm-200 text-navy-500 text-sm transition-colors">
            <Search className="h-4 w-4" />
            <span>Cari...</span>
            <kbd className="text-[11px] bg-warm-50 px-1.5 py-0.5 rounded border border-warm-200 text-navy-400 font-sans">
              /
            </kbd>
          </button>
          {/* Notification */}
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label="Notifikasi"
          >
            <Bell className="h-5 w-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500" />
          </Button>
        </div>
      </div>
    </header>
  );
}
