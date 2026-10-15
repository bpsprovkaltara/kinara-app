/**
 * Modul: task-status-tautan.ts
 * Tanggung jawab: Label + warna badge keadaan tautan aktivitas (M2).
 *   Aktivitas tertaut normal tidak diberi badge.
 */
export function getStatusTautanBadge(
  statusTautan: unknown,
): { label: string; className: string } | null {
  if (statusTautan === 'BELUM_TERTAUT') {
    return { label: 'Belum tertaut', className: 'bg-warm-100 text-navy-700 border-warm-300' };
  }
  if (statusTautan === 'PERLU_TAUTAN_ULANG') {
    return { label: 'Perlu ditautkan ulang', className: 'bg-amber-50 text-amber-800 border-amber-200' };
  }
  return null;
}
