import { defineConfig } from 'vitest/config';
import path from 'node:path';

/** Gate coverage terisolasi untuk kontrak dan orkestrasi integrasi Menara. */
export default defineConfig({
  test: {
    environment: 'node',
    // Di runtime Bun, `import { z } from 'zod'` yang di-externalize terbaca
    // undefined; inline zod agar ditransform vite.
    server: { deps: { inline: ['zod'] } },
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: [
      'tests/unit/application/menara/**/*.test.ts',
      'tests/unit/infrastructure/menara/**/*.test.ts',
      'tests/unit/integrations/menara-*.test.ts',
      'tests/unit/pegawai/menara-read-only.test.ts',
    ],
    coverage: {
      provider: 'istanbul',
      reporter: ['text', 'json-summary'],
      reportsDirectory: 'coverage/menara',
      include: [
        'src/application/services/menara-sync-service.ts',
        'src/infrastructure/menara/menara-client.ts',
        'src/shared/config/menara-feature.ts',
        'src/shared/validations/menara-sync.validation.ts',
      ],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'next/server': path.resolve(__dirname, './tests/mocks/next-server.ts'),
    },
  },
});
