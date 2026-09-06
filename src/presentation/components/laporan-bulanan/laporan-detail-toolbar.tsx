"use client";

/**
 * Modul: Komponen Klien: toolbar detail laporan bulanan
 * Tanggung jawab: Tombol Kembali (navigasi) dan Cetak (window.print) —
 * satu-satunya interaksi di halaman detail; sisanya dirender server.
 */

import { useRouter } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";

export function LaporanDetailToolbar() {
  const router = useRouter();

  return (
    <div className="flex items-center justify-between no-print">
      <Button variant="ghost" onClick={() => router.push("/laporan-bulanan")}>
        <ArrowLeft className="h-4 w-4 mr-2" />
        Kembali
      </Button>
      <Button onClick={() => window.print()}>
        <Printer className="h-4 w-4 mr-2" />
        Cetak
      </Button>
    </div>
  );
}
