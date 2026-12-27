/**
 * Kontrak statis `.github/workflows/ci.yml` untuk runner organisasi bersama
 * `bps6500` dan runner GitHub: tanpa Docker, jaringan, atau runner. Hanya membaca teks workflow,
 * jadi regresi ke runner hosted, sudo, port/network host statis, listener
 * non-loopback, atau prune global tertangkap sebelum run pertama di mesin bersama.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';

const repoRoot = path.resolve(__dirname, '../../..');
const raw = fs.readFileSync(path.join(repoRoot, '.github/workflows/ci.yml'), 'utf8');
// Baris komentar dibuang agar penjelasan ("tanpa sudo") tidak memicu larangan.
const stripComments = (text: string) =>
  text
    .split('\n')
    .filter((line) => !/^\s*#/.test(line))
    .join('\n');
const workflow = stripComments(raw);

/** Memisahkan teks `jobs:` menjadi blok per job (indentasi 2 spasi). */
function jobBlocks(text: string): Record<string, string> {
  const afterJobs = text.split(/^jobs:\n/m)[1] ?? '';
  const blocks: Record<string, string> = {};
  for (const block of afterJobs.split(/^(?= {2}[A-Za-z][\w-]*:\n)/m)) {
    const name = /^ {2}([A-Za-z][\w-]*):\n/.exec(block)?.[1];
    if (name) blocks[name] = block;
  }
  return blocks;
}

/** Memisahkan bagian `steps:` sebuah job menjadi blok per step (`      - `). */
function stepBlocks(job: string): string[] {
  const afterSteps = job.split(/^ {4}steps:\n/m)[1] ?? '';
  return afterSteps.split(/^(?= {6}- )/m).filter((step) => step.trim() !== '');
}

/** Port service yang tidak terikat eksplisit ke loopback host (dinamis). */
function nonLoopbackPorts(text: string): string[] {
  const entries = [...text.matchAll(/^ {8}ports:\n((?: {10}- .*\n)+)/gm)].flatMap((m) =>
    m[1]
      .trim()
      .split('\n')
      .map((line) => line.replace(/^\s*- /, '').trim()),
  );
  return entries.filter((entry) => !/^127\.0\.0\.1::\d+\/tcp$/.test(entry));
}

const jobs = jobBlocks(workflow);
const security = stepBlocks(jobs.security);
const quality = stepBlocks(jobs.quality);
const e2e = stepBlocks(jobs.e2e);
const indexOfStep = (steps: string[], needle: string | RegExp) =>
  steps.findIndex((step) => (typeof needle === 'string' ? step.includes(needle) : needle.test(step)));

describe('parser workflow untuk kontrak ini', () => {
  it('membaca empat job dengan step masing-masing', () => {
    expect(Object.keys(jobs)).toEqual(['docs', 'security', 'quality', 'e2e']);
    expect(quality.length).toBeGreaterThan(5);
    expect(e2e.length).toBeGreaterThan(5);
  });

  it('nonLoopbackPorts menandai pemetaan port yang terbuka di semua interface', () => {
    const fixture = (port: string) => `    services:\n      db:\n        ports:\n          - ${port}\n    env:\n`;
    for (const port of ['5432/tcp', '5432:5432', '0.0.0.0:5432:5432', '0.0.0.0::5432/tcp', '5432']) {
      expect(nonLoopbackPorts(fixture(port)), port).toEqual([port]);
    }
    expect(nonLoopbackPorts(fixture('127.0.0.1::5432/tcp'))).toEqual([]);
  });
});

describe('ci.yml pada runner bersama bps6500', () => {
  it('setiap job memilih runner lewat vars.CI_RUNNER (bawaan runner GitHub)', () => {
    const labels = workflow.match(/^ {4}runs-on:.*$/gm) ?? [];
    expect(labels).toHaveLength(4); // docs, security, quality, e2e
    const switchable = `    runs-on: \${{ fromJSON(vars.CI_RUNNER || '["ubuntu-latest"]') }}`;
    for (const label of labels) expect(label).toBe(switchable);
  });

  it.each([
    ['sudo', /\bsudo\b/],
    ['playwright --with-deps (memanggil sudo apt)', /--with-deps/],
    ['network host', /--network[ =]host/],
    ['port postgres host statis', /\b5432:5432\b/],
    ['koneksi ke localhost:5432', /localhost:5432/],
    ['bind semua interface 0.0.0.0', /0\.0\.0\.0/],
    ['prune/rmi Docker global', /docker\s+(?:system|image|container|volume|builder)\s+prune|docker\s+rmi\b/],
  ])('tidak memakai %s', (_nama, pola) => {
    expect(workflow).not.toMatch(pola);
  });

  it('memetakan port postgres dinamis hanya ke loopback dan membacanya dari job.services', () => {
    expect(workflow.match(/^ {8}ports:$/gm)).toHaveLength(2); // quality + e2e
    expect(workflow.match(/^ {10}- 127\.0\.0\.1::5432\/tcp$/gm)).toHaveLength(2);
    expect(nonLoopbackPorts(workflow)).toEqual([]);
    expect(workflow.match(/job\.services\.postgres\.ports\['5432'\]/g)).toHaveLength(2);
    expect(workflow).toContain('job.services.postgres.network');
    expect(workflow).toContain('job.services.postgres.id');
  });

  it.each([
    ['quality', quality],
    ['e2e', e2e],
  ])('job %s membuktikan di runtime bahwa postgres hanya terikat ke 127.0.0.1 sebelum install/test', (_job, steps) => {
    const idx = indexOfStep(steps, /docker inspect[^\n]*NetworkSettings\.Ports/);
    expect(idx).toBeGreaterThanOrEqual(0);
    const assertion = steps[idx];
    expect(assertion).toContain('PG_CONTAINER: ${{ job.services.postgres.id }}');
    expect(assertion).toContain('{{.HostIp}}');
    expect(assertion).toContain("grep -qx '5432/tcp 127.0.0.1'");
    expect(assertion).toContain("grep -vx '5432/tcp 127.0.0.1'");
    expect(assertion).toContain('exit 1');
    // Sebelum dependency dipasang atau test berjalan.
    expect(idx).toBeLessThan(indexOfStep(steps, 'bun install'));
    expect(idx).toBeLessThan(indexOfStep(steps, /bun run test:/));
  });

  it.each([
    ['quality', quality],
    ['e2e', e2e],
  ])('job %s memasang Node (setup-node) sebelum bun install dan prisma generate', (_job, steps) => {
    const node = indexOfStep(steps, 'actions/setup-node@');
    expect(node).toBeGreaterThanOrEqual(0);
    expect(node).toBeLessThan(indexOfStep(steps, 'bun install'));
    expect(node).toBeLessThan(indexOfStep(steps, 'bunx prisma generate'));
  });

  it('tidak memakai continue-on-error dan semua job berjalan tanpa kondisi job', () => {
    expect(workflow).not.toMatch(/continue-on-error/);
    for (const [name, block] of Object.entries(jobs)) {
      expect(block.split(/^ {4}steps:\n/m)[0], `job ${name}`).not.toMatch(/^ {4}if:/m);
    }
  });

  it('hanya memakai kondisi step yang dibenarkan', () => {
    const kondisi = [...workflow.matchAll(/^ {8}if: (.*)$/gm)].map((m) => m[1]);
    expect([...kondisi].sort()).toEqual(
      [
        "${{ !cancelled() && github.event_name == 'pull_request' }}", // gitleaks tetap jalan walau audit gagal
        "${{ !cancelled() && github.event_name == 'push' }}",
        '${{ !cancelled() }}', // zizmor
        "${{ always() && env.CI_OWNS_RESOURCES == '1' }}", // cleanup smoke container
        "${{ always() && env.CI_OWNS_RESOURCES == '1' }}", // cleanup smoke image
        "${{ failure() && env.CI_OWNS_RESOURCES == '1' }}", // dump docker logs E2E saat gagal
        "${{ always() && env.CI_OWNS_RESOURCES == '1' }}", // cleanup E2E container
        "${{ always() && env.CI_OWNS_RESOURCES == '1' }}", // cleanup E2E image
        'failure()',
        'always()', // unggah video rekaman gerak (motion-recording) walau suite gagal
        'always()', // unggah tangkapan layar UI (ui-screenshots) walau suite gagal
        "${{ always() && github.event_name == 'pull_request' }}", // cetak tangkapan layar UI (base64) di log PR
      ].sort(),
    );
  });

  it('memberi nama container dan image unik per run+attempt', () => {
    expect(workflow).toContain('name="kinara-ci-smoke-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"');
    expect(workflow).toContain('image="kinara-ci:${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"');
    expect(workflow).toContain('name="kinara-ci-e2e-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"');
    expect(workflow).toContain('image="kinara-ci-e2e:${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"');
    expect(workflow).not.toMatch(/kinara:ci\b|--name kinara-smoke\b/);
  });

  it('membersihkan hanya resource milik run ini, juga saat gagal', () => {
    const cleanup = workflow.match(/if: \$\{\{ always\(\) && env\.CI_OWNS_RESOURCES == '1' \}\}/g);
    expect(cleanup).toHaveLength(4);
    expect(workflow.match(/docker rm -fv "\$CI_CONTAINER"/g)).toHaveLength(2);
    expect(workflow.match(/docker image rm --no-prune "\$CI_IMAGE"/g)).toHaveLength(2);
  });

  it('memetakan port container smoke dan E2E dinamis ke loopback saja', () => {
    expect(workflow).toContain('-p 127.0.0.1::3000');
    // Hanya perintah `docker run` (lanjutan baris `\`) yang relevan; `mkdir -p`/`node -p` bukan publish port.
    const runs = [...workflow.matchAll(/docker run\b[^\n]*(?:\\\n[^\n]*)*/g)].map((m) => m[0]);
    expect(runs).toHaveLength(2);
    for (const runCmd of runs) {
      expect(runCmd).not.toMatch(/\s-p\s+(?!127\.0\.0\.1::\d+\s)\S+|--publish|\s-P\b/);
    }
  });

  it('job e2e menguji image produksi lewat E2E_BASE_URL tanpa NODE_ENV=production di level job', () => {
    const e2eHeader = jobs.e2e.split(/^ {4}steps:\n/m)[0];
    expect(e2eHeader).not.toMatch(/NODE_ENV:\s*production/);
    expect(jobs.e2e).toContain('-e NODE_ENV=production');
    expect(jobs.e2e).toContain('E2E_BASE_URL=http://${addr}');
    expect(jobs.e2e).toContain('/login');
    expect(jobs.e2e).toContain('playwright-report/');
  });

  it('memin setiap action ke SHA commit dan tidak menyimpan kredensial checkout', () => {
    const uses = workflow.match(/uses:\s*\S+/g) ?? [];
    expect(uses.length).toBeGreaterThan(0);
    for (const entry of uses) expect(entry).toMatch(/@[0-9a-f]{40}$/);
    const checkouts = workflow.match(/actions\/checkout@/g) ?? [];
    expect(workflow.match(/persist-credentials: false/g)).toHaveLength(checkouts.length);
  });

  it('mempertahankan semua gate CI yang sudah ada', () => {
    for (const perintah of [
      'gitleaks git --no-banner --redact --log-opts="$BASE_SHA..$HEAD_SHA" .',
      'gitleaks git --no-banner --redact --log-opts="HEAD" .',
      'bun install --frozen-lockfile',
      'bunx prisma generate',
      'bun run typecheck',
      'bun run lint',
      'bunx prisma migrate deploy',
      'bun run test:coverage',
      'docker build -t "$CI_IMAGE" .',
      "grep -q 'No pending migrations to apply'",
      'docker restart "$CI_CONTAINER"',
      'bun run test:e2e',
      'bun audit --audit-level=critical',
      'zizmor --no-progress .github/workflows',
    ]) {
      expect(workflow).toContain(perintah);
    }
    expect(workflow.match(/^ {2}(security|quality|e2e):$/gm)).toHaveLength(3);
  });
});

/**
 * oven-sh/setup-bun@v2.2.0 (SHA dipin) memasang bun di `join(homedir(), '.bun', 'bin')`
 * (src/action.ts) dan tidak membaca BUN_INSTALL; `os.homedir()` mengikuti $HOME proses.
 * Akun runner bersama sehingga ~/.bun/bin/bun tidak boleh ditimpa oleh job lain.
 */
describe('isolasi instalasi Bun per job pada runner bersama', () => {
  const ISOLATED_HOME = '${{ runner.temp }}/bun-home';
  const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8')) as {
    packageManager?: string;
  };

  it.each([
    ['security', security],
    ['quality', quality],
    ['e2e', e2e],
  ])('job %s: HOME dibelokkan hanya pada step setup-bun, bukan HOME runner', (_job, steps) => {
    const setup = indexOfStep(steps, 'oven-sh/setup-bun@');
    expect(setup).toBeGreaterThanOrEqual(0);
    expect(steps[setup]).toMatch(new RegExp(`^ {8}env:\\n {10}HOME: ${ISOLATED_HOME.replace(/[$.{}]/g, '\\$&')}$`, 'm'));
    expect(steps[setup]).toContain('bun-version-file: package.json');
    // Tidak ada step lain yang menimpa HOME proses.
    expect(steps.filter((step, i) => i !== setup && /^\s*HOME:/m.test(step))).toEqual([]);
  });

  it('tidak mengubah HOME runner lewat env job/workflow atau GITHUB_ENV', () => {
    expect(workflow.match(/^\s*HOME:/gm)).toHaveLength(3); // satu per job, hanya di step setup-bun
    expect(workflow).not.toMatch(/(?:^|[\s"'])HOME=[^\n]*GITHUB_ENV|echo\s+"?HOME=/m);
    // Env level workflow/job (indent 0/4) tidak boleh memuat HOME atau BUN_INSTALL.
    expect(workflow).not.toMatch(/^ {0,6}(?:HOME|BUN_INSTALL):/m);
  });

  it.each([
    ['security', security],
    ['quality', quality],
    ['e2e', e2e],
  ])('job %s: direktori bun dibuat bersih sebelum setup-bun', (_job, steps) => {
    const prepare = indexOfStep(steps, 'Prepare job-private Bun home');
    expect(prepare).toBeGreaterThanOrEqual(0);
    expect(prepare).toBeLessThan(indexOfStep(steps, 'oven-sh/setup-bun@'));
    expect(steps[prepare]).toContain('rm -rf "$RUNNER_TEMP/bun-home"');
    expect(steps[prepare]).toContain('mkdir -p "$RUNNER_TEMP/bun-home"');
    expect(prepare).toBeGreaterThan(indexOfStep(steps, 'actions/setup-node@'));
  });

  it.each([
    ['security', security],
    ['quality', quality],
    ['e2e', e2e],
  ])('job %s: BUN_INSTALL diarahkan ke direktori job dan toolchain diverifikasi sebelum pemakaian bun', (_job, steps) => {
    const verify = indexOfStep(steps, 'Isolate Bun state and verify toolchain');
    expect(verify).toBeGreaterThan(indexOfStep(steps, 'oven-sh/setup-bun@'));
    expect(verify).toBeLessThan(indexOfStep(steps, /\bbun (?:install|audit)\b/));
    const step = steps[verify];
    expect(step).toContain('bun_home="$RUNNER_TEMP/bun-home/.bun"');
    expect(step).toContain('echo "BUN_INSTALL=$bun_home" >> "$GITHUB_ENV"');
    // bun dan bunx harus resolve ke instalasi job, bukan ~/.bun/bin akun bersama.
    expect(step).toContain('for tool in bun bunx; do');
    expect(step).toContain('[ "$resolved" = "$bun_home/bin/$tool" ]');
    // Versi dibandingkan dengan manifest, bukan literal di workflow.
    expect(step).toContain('require("./package.json").packageManager.split("bun@")[1]');
    expect(step).toContain('[ "$(bun --version)" = "$expected" ]');
    // Cache install tidak boleh jatuh ke ~/.bun/install/cache bersama.
    expect(step).toContain('[ "$(bun pm cache)" = "$bun_home/install/cache" ]');
    expect(step.match(/exit 1/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it('versi bun berasal dari manifest (packageManager pin eksak), bukan literal di workflow', () => {
    expect(manifest.packageManager).toMatch(/^bun@\d+\.\d+\.\d+$/);
    expect(workflow).not.toMatch(/bun-version:/);
    expect(workflow).not.toContain('bun-download-url');
  });

  it('tidak memasang bun lewat jalur lain (installer curl|sh, ~/.bun) dan setup-bun selalu dipin SHA', () => {
    expect(workflow).not.toMatch(/bun\.sh\/install|npm\s+(?:i|install)\s+-g|\$HOME\/\.bun|~\/\.bun/);
    expect(workflow).not.toMatch(/curl[^\n]*\|\s*(?:ba)?sh\b/);
    expect(workflow.match(/oven-sh\/setup-bun@[0-9a-f]{40}\b/g)).toHaveLength(3);
    expect(workflow.match(/oven-sh\/setup-bun@/g)).toHaveLength(3);
  });
});

/**
 * Bun 1.3.14: `bunx` menaruh executable sementara di `os.tmpdir()` (TMPDIR, default /tmp),
 * terpisah dari BUN_INSTALL. Pada runner bersama itu berarti direktori sementara bersama
 * antar job, sehingga TMPDIR harus dibelokkan ke direktori milik job sebelum perintah bun apa pun.
 */
describe('isolasi TMPDIR (executable sementara bunx) per job pada runner bersama', () => {
  const TMP_STEP = 'Prepare job-private Bun temp';

  /** Isi `run: |` sebuah step, dengan indentasi YAML dibuang. */
  const runScript = (step: string) =>
    (step.split(/^ {8}run: \|\n/m)[1] ?? '')
      .split('\n')
      .map((line) => line.replace(/^ {10}/, ''))
      .join('\n');

  it.each([
    ['security', security],
    ['quality', quality],
    ['e2e', e2e],
  ])('job %s: TMPDIR milik job disiapkan sebelum setup-bun dan perintah bun/bunx apa pun', (_job, steps) => {
    const prepare = indexOfStep(steps, TMP_STEP);
    expect(prepare).toBeGreaterThanOrEqual(0);
    expect(prepare).toBeLessThan(indexOfStep(steps, 'oven-sh/setup-bun@'));
    expect(prepare).toBeGreaterThan(indexOfStep(steps, 'actions/setup-node@'));
    const firstBunCommand = steps.findIndex((step) => /^\s+(?:run:\s+|.*\s)bunx?\s/m.test(step));
    expect(firstBunCommand).toBeGreaterThan(prepare);
  });

  it.each([
    ['security', security],
    ['quality', quality],
    ['e2e', e2e],
  ])('job %s: direktori unik per run/attempt/job, dibuat eksklusif tanpa penghapusan', (_job, steps) => {
    const script = runScript(steps[indexOfStep(steps, TMP_STEP)]);
    expect(script).toContain('dir="$runner_temp/bun-tmp-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}-${GITHUB_JOB}"');
    // mkdir tanpa -p gagal bila sudah ada: isi run/job lain tidak dipakai ulang atau dihapus.
    expect(script).toMatch(/^mkdir -m 700 "\$dir"/m);
    expect(script).not.toMatch(/\brm\b|mkdir -p|\/tmp|mktemp/);
    expect(script).toContain('[ -n "${RUNNER_TEMP:-}" ]');
    expect(script).toContain('pwd -P');
    expect(script).toContain('echo "TMPDIR=$canonical" >> "$GITHUB_ENV"');
  });

  it('TMPDIR tidak diatur di level workflow/job/step dan /tmp tidak muncul di workflow', () => {
    expect(workflow).not.toMatch(/^ {0,10}TMPDIR:/m);
    expect(workflow.match(/TMPDIR=/g)).toHaveLength(3); // satu per job, lewat GITHUB_ENV
    expect(workflow).not.toMatch(/\/tmp\b/);
  });

  it.each([
    ['security', security],
    ['quality', quality],
    ['e2e', e2e],
  ])('job %s: toolchain memverifikasi TMPDIR kanonik di bawah RUNNER_TEMP dan dipakai bun', (_job, steps) => {
    const verify = indexOfStep(steps, 'Isolate Bun state and verify toolchain');
    expect(verify).toBeGreaterThan(indexOfStep(steps, 'oven-sh/setup-bun@'));
    const step = steps[verify];
    expect(step).toContain('[ "$TMPDIR" = "$(cd "$TMPDIR" && pwd -P)" ]');
    expect(step).toContain('"$(cd "$RUNNER_TEMP" && pwd -P)"/bun-tmp-*');
    expect(step).toContain(`[ "$(bun -e 'process.stdout.write(require("os").tmpdir())')" = "$TMPDIR" ]`);
  });

  describe('eksekusi nyata skrip persiapan (tanpa Docker/runner)', () => {
    const script = runScript(quality[indexOfStep(quality, TMP_STEP)] ?? '');
    const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-tmpdir-'));
    afterAll(() => fs.rmSync(sandbox, { recursive: true, force: true }));
    const run = (runnerTemp: string, envFile: string, extra: Record<string, string> = {}) =>
      spawnSync('bash', ['-eo', 'pipefail', '-c', script], {
        encoding: 'utf8',
        env: {
          PATH: process.env.PATH,
          RUNNER_TEMP: runnerTemp,
          GITHUB_ENV: envFile,
          GITHUB_RUN_ID: '42',
          GITHUB_RUN_ATTEMPT: '1',
          GITHUB_JOB: 'quality',
          ...extra,
        } as NodeJS.ProcessEnv,
      });

    it('membuat direktori 0700 kanonik (symlink RUNNER_TEMP di-resolve) dan menulis TMPDIR', () => {
      const real = path.join(sandbox, 'real-temp');
      fs.mkdirSync(real);
      const link = path.join(sandbox, 'link-temp');
      fs.symlinkSync(real, link);
      const envFile = path.join(sandbox, 'env-ok');
      const result = run(link, envFile);
      expect(result.status, result.stderr).toBe(0);
      const expected = path.join(fs.realpathSync(real), 'bun-tmp-42-1-quality');
      expect(fs.readFileSync(envFile, 'utf8')).toBe(`TMPDIR=${expected}\n`);
      expect((fs.statSync(expected).mode & 0o777).toString(8)).toBe('700');
    });

    it('gagal tertutup tanpa menghapus isi bila direktori sudah ada, dan tidak menulis TMPDIR', () => {
      const runnerTemp = path.join(sandbox, 'temp-exist');
      const existing = path.join(runnerTemp, 'bun-tmp-42-1-quality');
      fs.mkdirSync(existing, { recursive: true });
      fs.writeFileSync(path.join(existing, 'keep'), 'x');
      const envFile = path.join(sandbox, 'env-exist');
      const result = run(runnerTemp, envFile);
      expect(result.status).not.toBe(0);
      expect(fs.readFileSync(path.join(existing, 'keep'), 'utf8')).toBe('x');
      expect(fs.existsSync(envFile)).toBe(false);
    });

    it.each([
      ['kosong', ''],
      ['tidak ada', path.join(os.tmpdir(), 'ci-tmpdir-tidak-ada-xyz')],
    ])('menolak RUNNER_TEMP %s tanpa menulis TMPDIR', (_nama, runnerTemp) => {
      const envFile = path.join(sandbox, `env-bad-${_nama.replace(/\s/g, '-')}`);
      expect(run(runnerTemp, envFile).status).not.toBe(0);
      expect(fs.existsSync(envFile)).toBe(false);
    });

    it('job berbeda mendapat direktori berbeda di RUNNER_TEMP yang sama', () => {
      const runnerTemp = path.join(sandbox, 'temp-two');
      fs.mkdirSync(runnerTemp);
      expect(run(runnerTemp, path.join(sandbox, 'env-a')).status).toBe(0);
      expect(run(runnerTemp, path.join(sandbox, 'env-b'), { GITHUB_JOB: 'e2e' }).status).toBe(0);
      expect(fs.readdirSync(runnerTemp).sort()).toEqual(['bun-tmp-42-1-e2e', 'bun-tmp-42-1-quality']);
    });
  });
});

describe('langkah tes memakai bun test', () => {
  const coverage = quality[indexOfStep(quality, 'bun run test:coverage')] ?? '';
  const e2eTest = e2e[indexOfStep(e2e, 'bun run test:e2e')] ?? '';

  it('step coverage menjalankan bun run test:coverage tanpa shim node', () => {
    expect(coverage).not.toBe('');
    expect(coverage).not.toContain('node-shim');
  });

  it('workflow tidak memanggil Vitest', () => {
    expect(workflow).not.toMatch(/vitest/i);
  });

  it('Playwright di job e2e tetap memakai Node, tanpa shim', () => {
    expect(e2eTest).not.toBe('');
    expect(e2eTest).not.toContain('node-shim');
  });
});

describe('listener E2E pada runner bersama', () => {
  const script = stripComments(fs.readFileSync(path.join(repoRoot, 'scripts/e2e-server.sh'), 'utf8'));
  const playwrightConfig = fs.readFileSync(path.join(repoRoot, 'playwright.config.ts'), 'utf8');

  it('membuat build produksi dan menjalankannya hanya di loopback', () => {
    const exec = script.split('\n').filter((line) => line.startsWith('exec '));
    expect(script).toContain('NODE_ENV=development bun run db:seed');
    expect(script).toContain('bun run build');
    expect(exec).toEqual(['exec bun run start --port "$PORT" --hostname 127.0.0.1']);
    expect(script).not.toMatch(/0\.0\.0\.0|\s-H\b/);
  });

  it('tetap memakai origin localhost untuk cookie dan tidak melemahkan webServer', () => {
    expect(playwrightConfig).toContain('`http://localhost:${port}`');
    expect(playwrightConfig).toContain('reuseExistingServer: false');
    expect(playwrightConfig).toContain("listen(0,'127.0.0.1'");
  });
});
