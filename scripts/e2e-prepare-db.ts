/**
 * Siapkan DB E2E `kinara_<slug>_e2e_test` dari templat uji worktree ini
 * (tests/utils/test-db.ts), lalu cetak URL-nya untuk scripts/e2e-server.sh.
 */
import { prepareLocalTestDatabase } from '../tests/utils/test-db';

const url = await prepareLocalTestDatabase('_e2e');
if (!url) {
  throw new Error('TEST_DATABASE_URL wajib diisi (env atau .env.test, tanpa nama DB) untuk E2E; lihat docs/testing.md');
}
console.log(url);
