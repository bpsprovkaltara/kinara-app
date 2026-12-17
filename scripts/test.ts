/**
 * Pembungkus `bun test`: lane unit/integration, batas waktu luar, dan
 * persiapan DB uji integrasi (pola menara dan suaraku, ADR 0003 project-rules).
 *
 *   bun scripts/test.ts unit [-- argumen bun test]
 *   bun scripts/test.ts integration [-- argumen bun test]
 *   bun scripts/test.ts all
 *
 * Kenapa pembungkus: `bun test` tidak punya project maupun globalSetup, dan
 * mode gagalnya adalah hang tanpa error (mock factory async), jadi run dibatasi
 * waktu dari luar. DB integrasi disiapkan sekali per run (tests/global-setup.ts)
 * lalu dioper lewat env `KINARA_TEST_DATABASE_URL` (dipasang tests/setup.ts).
 */
import { prepareIntegrationDatabase } from '../tests/global-setup';

const BATAS_MS = Number(process.env.KINARA_TEST_TIMEOUT_MS ?? 10 * 60 * 1000);
const BERKAS_UNIT = ['tests/unit/'];
const BERKAS_INTEGRASI = ['tests/integration/', 'tests/api/'];

async function jalankan(args: string[], env: Record<string, string | undefined>): Promise<number> {
  const proc = Bun.spawn(['bun', 'test', '--isolate', ...args], {
    env: { ...process.env, ...env },
    stdio: ['inherit', 'inherit', 'inherit'],
    timeout: BATAS_MS,
    killSignal: 'SIGKILL',
  });
  const kode = await proc.exited;
  if (proc.signalCode) {
    console.error(`[test] dihentikan setelah ${BATAS_MS}ms (${proc.signalCode}); kemungkinan berkas hang.`);
    return 124;
  }
  return kode;
}

/** Argumen berawalan `-` adalah opsi (bentuk `--opsi=nilai`); sisanya path berkas. */
const adaPath = (extra: string[]) => extra.some((a) => !a.startsWith('-'));

async function unit(extra: string[]): Promise<number> {
  // Tanpa DB: test unit yang tak sengaja menyentuh DB gagal, bukan memakai DB integrasi.
  return jalankan([...extra, ...(adaPath(extra) ? [] : BERKAS_UNIT)], { KINARA_TEST_DATABASE_URL: undefined });
}

async function integration(extra: string[]): Promise<number> {
  const url = await prepareIntegrationDatabase();
  // Semua berkas berbagi satu DB run; bun test menjalankan berkas berurutan.
  // Runner CI bersama lambat: uji dan beforeAll bisa melewati batas bawaan 5 dtk.
  return jalankan(['--timeout', '30000', ...extra, ...(adaPath(extra) ? [] : BERKAS_INTEGRASI)], {
    KINARA_TEST_DATABASE_URL: url,
  });
}

const [lane, ...sisa] = process.argv.slice(2);
const extra = sisa[0] === '--' ? sisa.slice(1) : sisa;
const lanes: Record<string, (extra: string[]) => Promise<number>> = {
  unit,
  integration,
  all: async (e) => (await unit(e)) || (await integration(e)),
};
if (!lane || !(lane in lanes)) {
  console.error('pemakaian: bun scripts/test.ts <unit|integration|all> [-- argumen bun test]');
  process.exit(2);
}
process.exit(await lanes[lane](extra));
