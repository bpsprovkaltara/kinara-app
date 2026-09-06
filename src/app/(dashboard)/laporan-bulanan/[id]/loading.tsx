/**
 * Modul: Loading: /laporan-bulanan/[id]
 * Tanggung jawab: Menjaga UX loading saat Server Component mengambil data.
 */

import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex items-center justify-center min-h-64 p-6">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  );
}
