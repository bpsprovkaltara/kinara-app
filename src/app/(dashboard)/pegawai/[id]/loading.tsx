/**
 * Modul: Loading: /pegawai/[id]
 * Tanggung jawab: Menjaga UX loading lama saat Server Component mengambil data.
 */

import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex flex-col items-center justify-center py-24">
      <Loader2 className="h-8 w-8 animate-spin text-navy-400 mb-3" />
      <p className="text-sm text-navy-500">Memuat data pegawai...</p>
    </div>
  );
}
