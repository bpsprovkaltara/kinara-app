import { randomBytes } from 'node:crypto';
import { seedIntegrationDatabase } from '../tests/utils/seed-integration-database';
import { dropLocalTestDatabase, prepareLocalTestDatabase } from '../tests/utils/test-db';

// Argumen opsional: hanya jalankan berkas tertentu (mis. `bun run test:bun:integration tests/integration/foo.test.ts`).
const files = process.argv.length > 2
  ? process.argv.slice(2)
  : Array.from(new Bun.Glob('tests/{integration,api}/**/*.test.ts').scanSync()).sort();
if (files.length === 0) throw new Error('Tidak ada berkas tes integrasi');

const stop = new AbortController();
const interrupt = () => stop.abort();
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);

let url: string | null = null;
try {
  // Setiap proses mendapat DB run sendiri agar teardown tidak menghapus DB runner lain.
  url = await prepareLocalTestDatabase(`_bun_${randomBytes(6).toString('hex')}`);
  if (!url) {
    throw new Error('TEST_DATABASE_URL wajib diisi (env atau .env.test, tanpa nama DB) untuk suite integrasi; lihat docs/testing.md');
  }
  await seedIntegrationDatabase(url);
  stop.signal.throwIfAborted();

  const runner = Bun.spawn([
    process.execPath, '--no-env-file', 'test', '--isolate', '--max-concurrency=1', '--timeout=30000',
    ...files.map((file) => `./${file}`),
  ], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: ['inherit', 'inherit', 'inherit'],
    signal: stop.signal,
  });
  process.exitCode = await runner.exited;
} finally {
  try {
    if (url) await dropLocalTestDatabase(url);
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', interrupt);
  }
}
