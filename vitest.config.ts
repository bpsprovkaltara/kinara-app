import { defineConfig } from 'vitest/config';
import path from 'path';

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
