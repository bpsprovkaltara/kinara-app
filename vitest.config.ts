import { defineConfig } from 'vitest/config';
import path from 'path';

// Kode server (bukan komponen/halaman browser) tetap ber-gate 80% di keempat metrik.
const SERVER_CODE =
  '{src/{core,application,infrastructure,interface-adapters,shared,shared-kernel}/**,src/app/api/**}';
const GATE_80 = { lines: 80, functions: 80, branches: 80, statements: 80 };

/**
 * Dua project (TESTING.md §2b): `unit` tanpa DB/Redis/jaringan, dan
 * `integration` terhadap DB uji worktree (`tests/global-setup.ts`).
 */
export default defineConfig({
  test: {
    environment: 'node',
    // Di runtime Bun, `import { z } from 'zod'` yang di-externalize terbaca
    // undefined; inline zod agar ditransform vite.
    server: { deps: { inline: ['zod'] } },
    globals: true,
    // Nilai non-rahasia khusus test; DATABASE_URL diisi tests/setup.ts dari globalSetup.
    env: { NEXTAUTH_SECRET: 'test-secret', AUTH_SECRET: 'test-secret' },
    setupFiles: ['./tests/setup.ts'],
    pool: 'forks',
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts', 'tests/api/**/*.test.ts'],
          globalSetup: ['./tests/global-setup.ts'],
          // Semua file berbagi satu DB run; jalankan berurutan seperti singleFork di Vitest 3.
          fileParallelism: false,
          // Runner CI bersama lambat: uji dan beforeAll (instrumentasi coverage) bisa melewati batas bawaan 5/10 dtk.
          hookTimeout: 30_000,
          testTimeout: 30_000,
        },
      },
    ],
    coverage: {
      provider: 'istanbul', // v8 butuh node:inspector, tidak ada di Bun
      reporter: ['text', 'json', 'html'],
      include: ['src/**', 'proxy.ts'],
      exclude: [
        'src/infrastructure/database/prisma/generated-client/**', // client Prisma hasil `prisma generate`
        'src/**/*.d.ts', // deklarasi tipe saja
      ],
      thresholds: {
        // Floor global = baseline terukur (docs/testing.md); hanya boleh naik, target 80.
        lines: 53,
        functions: 42,
        branches: 44,
        statements: 52,
        [SERVER_CODE]: GATE_80,
        // Gate Menara 80% (dulu vitest.menara-coverage.config.ts): agregat 4 file ini sendiri,
        // supaya file Menara yang turun tidak tertutup agregat kode server yang besar.
        '{src/application/services/menara-sync-service.ts,src/infrastructure/menara/menara-client.ts,src/shared/config/menara-feature.ts,src/shared/validations/menara-sync.validation.ts}':
          GATE_80,
        // Gate "sync tim" 80% (issue #58 AC4): berkas inti feed changes/snapshot
        // Sync API tim beserta pintu tulis keanggotaan bersama — agregat sendiri
        // dengan alasan yang sama dengan gate Menara di atas (file kecil ini
        // tidak boleh tersembunyi di balik agregat SERVER_CODE yang jauh lebih besar).
        '{src/application/services/team-membership-writer.ts,src/application/services/sync-api/*.ts}':
          GATE_80,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'next/server': path.resolve(__dirname, './tests/mocks/next-server.ts'),
    },
  },
});
