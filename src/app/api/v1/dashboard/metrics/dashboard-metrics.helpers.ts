/**
 * Modul: dashboard-metrics.helpers.ts
 * Tanggung jawab: Re-export helper agregasi aktivitas dari lokasi netral.
 *   Dipindah ke src/core/services/activity-aggregation.ts agar dapat dipakai
 *   oleh use case tanpa bergantung pada layer app.
 *
 * @deprecated Import langsung dari '@/core/services/activity-aggregation'.
 */

export type {
  ActivitySummary,
  ActivityStatusCountRow,
  ActivityStatusCountByRkAnggotaRow,
} from '@/core/services/activity-aggregation';

export {
  summarizeActivityStatusCounts,
  summarizeActivityStatusCountsByRkAnggota,
  sumActivitySummaries,
} from '@/core/services/activity-aggregation';
