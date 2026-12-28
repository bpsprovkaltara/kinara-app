/**
 * Modul: Hook: use-search-query-param.ts
 * Tanggung jawab: Mengisi kotak cari halaman daftar dari parameter `?q=` di URL,
 *   misalnya saat pengguna membuka hasil dari pencarian global topbar.
 */

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Setiap kali `?q=` berubah (termasuk navigasi ke halaman yang sama dengan
 * kueri baru), nilainya diteruskan ke `onQuery`. Tanpa `?q=` kotak cari dibiarkan.
 */
export function useSearchQueryParam(onQuery: (value: string) => void) {
  const q = useSearchParams()?.get("q");
  useEffect(() => {
    if (q) onQuery(q);
    // onQuery biasanya setter useState yang stabil; cukup bereaksi pada perubahan q.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
}
