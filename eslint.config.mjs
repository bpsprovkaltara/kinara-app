import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypeScript from 'eslint-config-next/typescript';
import vitest from '@vitest/eslint-plugin';
import playwright from 'eslint-plugin-playwright';
import comments from '@eslint-community/eslint-plugin-eslint-comments';

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    rules: {
      // Pertahankan baseline lint proyek saat mengadopsi preset resmi Next.js 16.
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'warn',
      'prefer-const': 'off',
      'react/no-unknown-property': 'off',
      'react-hooks/incompatible-library': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/set-state-in-render': 'off',
    },
  },
  // ---- Aturan test (TESTING.md §5b) --------------------------------------
  // Test tanpa assertion, test fokus/skip, dan tunggu tetap adalah test palsu;
  // aturan ini error, bukan warning.
  {
    name: 'test/vitest',
    files: ['tests/**/*.ts'],
    ignores: ['tests/e2e/**'],
    plugins: { vitest },
    rules: {
      // Helper expect*/assert* (expectCrudCycle, expectErr, assertOk, ...) juga menegaskan hasil.
      'vitest/expect-expect': ['error', { assertFunctionNames: ['expect', 'expect*', 'assert*'] }],
      'vitest/no-focused-tests': 'error',
      'vitest/no-disabled-tests': 'error',
      'vitest/no-conditional-expect': 'error',
      // bun:test menerima pesan kegagalan sebagai argumen kedua expect().
      'vitest/valid-expect': ['error', { maxArgs: 2 }],
      'vitest/no-identical-title': 'error',
    },
  },
  {
    name: 'test/playwright',
    files: ['tests/e2e/**/*.ts'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/expect-expect': 'error',
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-force-option': 'error',
      'playwright/no-focused-test': 'error',
      'playwright/no-skipped-test': 'error',
      'playwright/no-networkidle': 'error',
      'playwright/prefer-web-first-assertions': 'error',
      'playwright/no-conditional-in-test': 'error',
    },
  },
  {
    // Setiap eslint-disable di test wajib menyebut alasannya (dan issue bila skip).
    name: 'test/eslint-comments',
    files: ['tests/**/*.ts'],
    plugins: { '@eslint-community/eslint-comments': comments },
    rules: { '@eslint-community/eslint-comments/require-description': 'error' },
  },
  globalIgnores([
    '.claude/worktrees/**',
    'test-results/**',
    'playwright-report/**',
    'scratch/**',
    '.next/**',
    'node_modules/**',
    'coverage/**',
    'src/infrastructure/database/prisma/generated-client/**',
    'next-env.d.ts',
    // Salinan registry DS BPS (ADR 0003 repo design-system, issue #62):
    // di-lint & dites di repo design-system, jangan diedit di sini — tarik
    // ulang lewat `bunx shadcn@4.22.1 add @bps/<item> --overwrite` (lihat
    // AGENTS.md). Pola ignore ini identik dengan eslint.config.mjs Menara
    // dan Suaraku, disesuaikan ke path Kinara (alias "ui" dipindah ke
    // registry-ui/ karena ui/ Kinara sudah berisi komponen lokal sendiri,
    // bukan salinan registry — lihat komentar pada components.json).
    'src/presentation/components/registry-ui/**',
    // Pola registry (registry:component) juga salinan yang tidak disunting.
    'src/presentation/components/patterns/**',
  ]),
]);
