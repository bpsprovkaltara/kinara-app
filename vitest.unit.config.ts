import { defineConfig } from 'vitest/config';
import path from 'node:path';

/** Unit test murni tidak memerlukan PostgreSQL global setup. */
export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'next/server': path.resolve(__dirname, './tests/mocks/next-server.ts'),
    },
  },
});
