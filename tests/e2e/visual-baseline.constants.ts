/**
 * Ambang selisih tangkapan layar baseline (issue #60, acceptance criteria
 * "ambang selisih yang dianggap sama ditetapkan dan tercatat").
 *
 * 0.01 (maksimal 1% piksel berbeda) dipilih karena toleran terhadap
 * antialiasing font/subpixel rendering yang bisa berbeda tipis antar-run
 * Chromium headless yang sama, tapi cukup ketat untuk menangkap pergeseran
 * layout atau perubahan warna nyata dari migrasi Tailwind 4 (issue #61).
 * Dikonsumsi oleh tests/e2e/visual-baseline.spec.ts sebagai
 * `maxDiffPixelRatio`; diuji di
 * tests/unit/e2e/visual-baseline-constants.test.ts supaya nilainya tidak
 * berubah diam-diam tanpa review.
 */
export const VISUAL_DIFF_MAX_PIXEL_RATIO = 0.01;
