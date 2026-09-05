/**
 * Daftar pengecualian sementara untuk pagar arsitektur.
 *
 * Setiap entri di sini adalah pelanggaran yang sudah ada sebelum pagar
 * dinyalakan. Daftar ini HANYA BOLEH MENYUSUT. Menambah file tanpa menaikkan
 * angka MAX-nya akan membuat CI merah — itu memang tujuannya.
 *
 * Setiap PR pembersihan wajib menurunkan MAX yang bersangkutan.
 * Lihat docs/architecture.md dan plans/016-migrasi-arsitektur.md.
 */

/**
 * Path route App Router mengandung `(group)` dan `[param]`, yang bagi minimatch
 * adalah sintaks glob — tanpa di-escape, entri allowlist tak pernah cocok dan
 * pengecualiannya diam-diam tak berlaku.
 */
export function escapeGlob(path) {
  return path.replace(/[()[\]{}!*?+@]/g, "\\$&");
}

/** File yang melanggar arah dependensi antar lapisan. */
export const LAYER_ALLOWLIST = [
  'src/app/api/health/route.ts',
  'src/app/api/v1/aktivitas/[id]/approve-proposal/route.ts',
  'src/app/api/v1/aktivitas/[id]/lampiran/[lampiranId]/approve/route.ts',
  'src/app/api/v1/aktivitas/[id]/lampiran/[lampiranId]/reject/route.ts',
  'src/app/api/v1/aktivitas/[id]/lampiran/route.ts',
  'src/app/api/v1/aktivitas/[id]/mark-reviewed/route.ts',
  'src/app/api/v1/aktivitas/[id]/reject-proposal/route.ts',
  'src/app/api/v1/aktivitas/[id]/route.ts',
  'src/app/api/v1/aktivitas/[id]/status/route.ts',
  'src/app/api/v1/aktivitas/[id]/submit-review/route.ts',
  'src/app/api/v1/aktivitas/[id]/verify/route.ts',
  'src/app/api/v1/aktivitas/propose/route.ts',
  'src/app/api/v1/aktivitas/route.ts',
  'src/app/api/v1/anggota-tim/check-ketua/route.ts',
  'src/app/api/v1/bahan/[id]/route.ts',
  'src/app/api/v1/cron/notifikasi/deadline/route.ts',
  'src/app/api/v1/cron/penugasan/auto-assess/route.ts',
  'src/app/api/v1/cron/penugasan/close-cycles/route.ts',
  'src/app/api/v1/cron/penugasan/open-cycles/route.ts',
  'src/app/api/v1/cron/penugasan/release-scheduled/route.ts',
  'src/app/api/v1/cron/uploads/cleanup/route.ts',
  'src/app/api/v1/iku/[id]/route.ts',
  'src/app/api/v1/iku/route.ts',
  'src/app/api/v1/integrations/kipapp/batches/route.ts',
  'src/app/api/v1/integrations/kipapp/import/route.ts',
  'src/app/api/v1/integrations/kipapp/raw-payloads/[id]/reprocess/route.ts',
  'src/app/api/v1/kegiatan/[id]/bahan/[bahanId]/route.ts',
  'src/app/api/v1/kegiatan/[id]/bahan/route.ts',
  'src/app/api/v1/kegiatan/[id]/rk-anggota/route.ts',
  'src/app/api/v1/kegiatan/[id]/route.ts',
  'src/app/api/v1/kegiatan/route.ts',
  'src/app/api/v1/laporan-bulanan/[id]/route.ts',
  'src/app/api/v1/laporan-bulanan/route.ts',
  'src/app/api/v1/penugasan-target/route.ts',
  'src/app/api/v1/proyek/[id]/bahan/[bahanId]/route.ts',
  'src/app/api/v1/proyek/[id]/bahan/route.ts',
  'src/app/api/v1/proyek/[id]/route.ts',
  'src/app/api/v1/proyek/route.ts',
  'src/app/api/v1/rk-anggota/[id]/anggota/[pegawaiId]/route.ts',
  'src/app/api/v1/rk-anggota/[id]/anggota/route.ts',
  'src/app/api/v1/rk-anggota/[id]/route.ts',
  'src/app/api/v1/rk-anggota/route.ts',
  'src/app/api/v1/rk-ketua/[id]/route.ts',
  'src/app/api/v1/rk-ketua/route.ts',
  'src/app/api/v1/siklus-penugasan/[id]/close/route.ts',
  'src/app/api/v1/siklus-penugasan/[id]/release/route.ts',
  'src/app/api/v1/siklus-penugasan/[id]/schedule-release/route.ts',
  'src/app/api/v1/siklus-penugasan/route.ts',
  'src/app/api/v1/tim/[id]/bahan/[bahanId]/route.ts',
  'src/app/api/v1/tim/[id]/bahan/route.ts',
  'src/app/api/v1/upload/route.ts',
  'src/app/api/v1/uploads/[...path]/route.ts',
];
export const LAYER_MAX = 52;

/** File yang melewati batas 600 baris. */
export const SIZE_ALLOWLIST = [
  'src/app/(dashboard)/iku/page.tsx',
  'src/app/(dashboard)/kegiatan/page.tsx',
  'src/app/(dashboard)/rk-anggota/page.tsx',
  'src/app/(dashboard)/rk-ketua/page.tsx',
  'src/application/services/kipapp/kipapp-import-service.ts',
  'src/presentation/components/task/bulk-delegasi-kegiatan-sheet.tsx',
  'src/presentation/components/task/task-gantt-view.tsx',
];
export const SIZE_MAX = 7;

/** File yang masih mengambil data awal halaman dari klien. */
export const CLIENT_FETCH_ALLOWLIST = [];
export const CLIENT_FETCH_MAX = 0;
