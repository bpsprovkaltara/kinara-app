/**
 * Issue #54 — Status lapangan pada keanggotaan: dialog ubah status
 * (SESUAI/TIDAK_AKTIF) + catatan di "Kelola Anggota Tim".
 *
 * Ditulis sebagai spec terpisah (bukan ditambahkan ke role-matrix.spec.ts):
 * role-matrix.spec.ts memvalidasi satu DeniedCase per role lewat matriks
 * generik (lihat tests/e2e/roles.ts), bukan alur dialog multi-langkah. Spec
 * ini otomatis ikut `bun run test:e2e` (playwright.config.ts: semua
 * `tests/e2e/*.spec.ts` kecuali `visual-baseline.spec.ts` masuk project
 * `chromium`) — TIDAK perlu didaftarkan manual.
 *
 * Belum pernah dijalankan oleh agent ini (kebijakan sesi: jangan membuka
 * browser/Playwright/test:e2e — dijalankan di gate oleh pemanggil). Review
 * selector berikut terhadap DOM nyata sebelum pertama kali menjalankannya:
 * - Tombol baris tim: `button[title="Kelola Anggota"]` (dipakai juga di
 *   tests/e2e/visual-baseline.spec.ts, sudah terverifikasi stabil).
 * - Menu per-anggota: tombol ikon `MoreVertical` (tanpa title/aria-label
 *   eksplisit saat ini) di kolom terakhir tabel anggota — dicari lewat
 *   tombol terakhir pada baris pertama tabel.
 * - Item dropdown "Ubah Status Lapangan" / "Tandai Sesuai" (lihat
 *   member-management-panel.tsx).
 * - Dialog: judul "Ubah Status Lapangan", select #status-lapangan, textarea
 *   #catatan-status, tombol submit "Simpan Status" (lihat
 *   status-keanggotaan-dialog.tsx).
 */
import { expect, test } from '@playwright/test';
import { storageStatePath } from './roles';

test.describe('dialog status lapangan keanggotaan (issue #54)', () => {
  test.use({ storageState: storageStatePath('ppk') });

  test('PPK mengubah status anggota ke Tidak Aktif lalu kembali ke Sesuai', async ({ page }) => {
    await page.goto('/tim');
    await page.locator('button[title="Kelola Anggota"]').first().click();
    await expect(page.getByText('Kelola Anggota Tim').first()).toBeVisible();

    const firstRow = page.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible();
    // Kolom terakhir tabel anggota: tombol menu (ikon MoreVertical, tanpa label).
    await firstRow.getByRole('button').last().click();

    await page.getByRole('menuitem', { name: 'Ubah Status Lapangan' }).click();
    await expect(page.getByText('Ubah Status Lapangan').first()).toBeVisible();

    await page.locator('#status-lapangan').click();
    await page.getByRole('option', { name: 'Tidak Aktif' }).click();
    await page.locator('#catatan-status').fill('E2E: sedang tugas belajar');
    await page.getByRole('button', { name: 'Simpan Status' }).click();

    // Dialog ubah status menutup, lalu badge baris berubah jadi "Tidak Aktif".
    await expect(page.getByText('Ubah Status Lapangan')).toHaveCount(0);
    await expect(firstRow.getByText('Tidak Aktif')).toBeVisible();

    // Kembalikan ke SESUAI supaya run berikutnya (dan baseline lain) tidak terpengaruh.
    await firstRow.getByRole('button').last().click();
    await page.getByRole('menuitem', { name: 'Tandai Sesuai' }).click();
    await page.getByRole('button', { name: 'Simpan Status' }).click();
    await expect(firstRow.getByText('Sesuai', { exact: true })).toBeVisible();
  });
});
