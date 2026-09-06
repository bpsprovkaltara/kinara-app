/**
 * Modul: Loading: /rencana-kinerja
 * Tanggung jawab: Menjaga UX loading saat Server Component mengambil data.
 */

import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex flex-col items-center justify-center py-24">
      <Loader2 className="h-8 w-8 animate-spin text-gray-400 mb-3" />
      <p className="text-sm text-gray-500">Memuat rencana kinerja...</p>
    </div>
  );
}
