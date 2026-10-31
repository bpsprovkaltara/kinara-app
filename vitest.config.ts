import { defineConfig } from 'vitest/config';
import path from 'path';
import fs from 'fs';

/**
 * Muat variabel dari `.env.test` (jika ada) agar integration test memakai DB
 * terisolasi (`kinara_test`), bukan DB development. Tanpa dependency dotenv:
 * parser sederhana key=value dengan dukungan tanda kutip dan komentar `#`.
 */
function loadTestEnv(): Record<string, string> {
  const file = path.resolve(__dirname, '.env.test');
  if (!fs.existsSync(file)) return {};
  const env: Record<string, string> = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[match[1]] = value;
  }
  return env;
}

export default defineConfig({
  test: {
    environment: 'node',
    // Di runtime Bun, `import { z } from 'zod'` yang di-externalize terbaca
    // undefined; inline zod agar ditransform vite.
    server: { deps: { inline: ['zod'] } },
    globals: true,
    env: loadTestEnv(),
    setupFiles: ['./tests/setup.ts'],
    globalSetup: ['./tests/global-setup.ts'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    coverage: {
      provider: 'istanbul',
      reporter: ['text', 'json', 'html'],
      thresholds: {
        lines: 80,
        functions: 80,
        // shortcut: istanbul (v8 tidak jalan di Bun) mengukur cabang 73%, naikkan ke 80 lewat fachriizzudin/project-rules#59.
        branches: 73,
        statements: 80,
      },
      exclude: [
        'node_modules/**',
        '.next/**',
        'prisma/**',
        'scratch/**',
        'scripts/**',
        'src/app/**/page.tsx',
        'src/app/**/layout.tsx',
        'src/app/**/loading.tsx',
        'src/components/**',
        'src/infrastructure/database/prisma/generated-client/**',
        'src/presentation/**',
        'tests/**',
        '*.mjs',
        'check-*.ts',
        'next-env.d.ts',
        '**/*.config.ts',
        '**/types/**',
      ],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'next/server': path.resolve(__dirname, './tests/mocks/next-server.ts'),
    },
  },
});
