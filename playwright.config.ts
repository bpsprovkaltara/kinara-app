import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

/** Port bebas dari OS, dipilih sekali di proses utama; worker mewarisi env. */
function freePort(): string {
  const script = "const s=require('net').createServer().listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})";
  return execFileSync(process.execPath, ['-e', script], { encoding: 'utf8' }).trim();
}

/** Validasi PW_WORKERS sebagai integer positif agar nilai tidak valid gagal jelas. */
function parsePositiveWorkers(raw: string | undefined, fallback: number): number {
  if (raw === undefined) return fallback;
  if (!/^[1-9]\d*$/.test(raw)) {
    throw new Error(`Invalid PW_WORKERS=${JSON.stringify(raw)}: expected a positive integer.`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error(`Invalid PW_WORKERS=${JSON.stringify(raw)}: expected a positive integer.`);
  }
  return value;
}

const port = (process.env.E2E_PORT ??= freePort());
// Origin konsisten untuk Playwright dan cookie Auth.js.
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`;
const mailKey = randomBytes(32).toString('base64');
const ssoPort = (process.env.E2E_SSO_PORT ??= freePort());
const testSecret = 'e2e-test-secret-key-minimum-32-chars';

function server(origin: string, serverPort: string) {
  return {
    url: `${origin}/api/health`,
    // Jangan pernah menguji server worktree lain yang kebetulan hidup.
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      ...process.env,
      PORT: serverPort,
      AUTH_URL: origin,
      NEXTAUTH_URL: origin,
      NEXT_PUBLIC_APP_URL: origin,
      AUTH_SECRET: testSecret,
      NEXTAUTH_SECRET: testSecret,
      AUTH_TRUST_HOST: 'true',
      // Tanpa Redis dan Menara sungguhan: cache BYPASS, profil pegawai read-only.
      REDIS_URL: '',
      MENARA_BASE_URL: '',
      MENARA_API_KEY: '',
      MENARA_READ_ONLY: 'true',
      // Kotak Masuk hidup agar menu tampil; host .invalid tidak pernah dihubungi (API ditiru di spec).
      MAIL_IMAP_HOST: 'imap.e2e.invalid',
      MAIL_CRED_ENC_KEY: mailKey,
    },
  };
}

/**
 * Chromium headless. Project `setup` login sekali per role lewat form dan
 * menyimpan `.auth/<role>.json`; spec lain memakai storageState itu.
 */
export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  // Lulus setelah retry tetap gagal di CI; retry 1 hanya untuk merekam trace (TESTING.md §5).
  failOnFlakyTests: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  fullyParallel: true,
  // Satu worker: beberapa skenario mengubah fixture tim dan role pada database yang sama.
  // PW_WORKERS tetap mengikuti batas mesin (TESTING.md §5e).
  workers: process.env.CI ? 1 : Math.min(parsePositiveWorkers(process.env.PW_WORKERS, 2), 1),
  timeout: 60_000,
  // Run yang macet harus melepas browser slot.
  globalTimeout: 30 * 60_000,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure', video: 'retain-on-failure' },
  // outputDir dipindah ke subfolder sendiri: Playwright mengosongkan outputDir
  // di awal tiap run. `test-results/visual-baseline/` (baseline tangkapan
  // layar, issue #60) harus bertahan lintas run supaya run kedua bisa
  // dibandingkan ke baseline run pertama — jadi tidak boleh ikut dibersihkan.
  outputDir: 'test-results/artifacts',
  // Baseline tangkapan layar (issue #60) disimpan sebagai artefak di
  // `test-results/` (di-gitignore), bukan `tests/e2e/visual-baseline.spec.ts-snapshots/`
  // bawaan Playwright yang ikut ter-commit ke repo.
  snapshotPathTemplate: 'test-results/visual-baseline/{testFilePath}/{arg}{ext}',
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    // visual-baseline punya spec sendiri: cegah dobel-match bila dijalankan
    // tanpa filter --project (mis. `playwright test <file>`).
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
      // Image CI berjalan tanpa SSO dan tanpa Accounts tiruan.
      testIgnore: process.env.E2E_BASE_URL ? /(visual-baseline|accounts-sso)\.spec\.ts/ : /visual-baseline\.spec\.ts/,
    },
    // Sengaja dijalankan: `bun run test:e2e:baseline` (--project=visual-baseline).
    // `bun run test:e2e` memilih project secara eksplisit (setup+chromium) agar
    // project ini TIDAK ikut rutin (acceptance criteria #60).
    { name: 'visual-baseline', testMatch: /visual-baseline\.spec\.ts/, use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
  ],
  // E2E_BASE_URL: uji server luar (mis. image produksi di CI), tanpa webServer lokal.
  webServer: process.env.E2E_BASE_URL ? undefined : [
    { ...server(baseURL, port), command: 'bash scripts/e2e-server.sh' },
    // Sesudah server pertama siap: memakai build dan DB yang sama, dengan SSO aktif.
    { ...server(`http://localhost:${ssoPort}`, ssoPort), command: 'bun scripts/e2e-sso-server.ts' },
  ],
});
