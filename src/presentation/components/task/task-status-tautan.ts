/**
 * Modul: task-status-tautan.ts
 * Tanggung jawab: Label + warna badge keadaan tautan aktivitas (M2).
 *   Aktivitas tertaut normal tidak diberi badge.
 */
export function getStatusTautanBadge(
  statusTautan: unknown,
): { label: string; className: string } | null {
  if (statusTautan === 'BELUM_TERTAUT') {
    return { label: 'Belum tertaut', className: 'bg-muted text-content-secondary border-border-strong' };
  }
  if (statusTautan === 'PERLU_TAUTAN_ULANG') {
    return { label: 'Perlu ditautkan ulang', className: 'bg-warning-bg text-content-accent border-warning/30' };
  }
  if (statusTautan === 'TERTAUT_RK_SKP') {
    return { label: 'RK di SKP', className: 'bg-muted text-content-secondary border-border-strong' };
  }
  return null;
}
