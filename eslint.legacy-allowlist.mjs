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
  'src/app/api/v1/aktivitas/[id]/lampiran/route.ts',
  'src/app/api/v1/aktivitas/route.ts',
  'src/app/api/v1/cron/penugasan/auto-assess/route.ts',
  'src/app/api/v1/integrations/kipapp/batches/route.ts',
  'src/app/api/v1/rk-anggota/route.ts',
  'src/app/api/v1/upload/route.ts',
  'src/app/api/v1/uploads/[...path]/route.ts',
];
export const LAYER_MAX = 9;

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
