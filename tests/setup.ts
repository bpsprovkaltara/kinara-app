/**
 * Test Setup
 *
 * Preload `bun test` (bunfig.toml `[test] preload`) untuk semua berkas test;
 * menggantikan `setupFiles`, `env` dan alias `next/server` di vitest.config.ts.
 */

import { beforeAll, afterAll, mock } from 'bun:test';
import * as nextServerStub from './mocks/next-server';

declare global {
  var testUserId: string;
  var testOrgId: string;
  var testPegawaiId: string;
}

global.testUserId = 'test-user-id';
global.testOrgId = 'test-org-id';
global.testPegawaiId = 'test-pegawai-id';

// Stub minimal next/server untuk route handler (dulu alias Vite). Factory
// sinkron: factory async bisa membuat bun test menggantung.
mock.module('next/server', () => nextServerStub);

beforeAll(() => {
  // Setup before all tests
  console.log('🧪 Starting test suite...');
});

afterAll(() => {
  // Cleanup after all tests
  console.log('✅ Test suite completed');
});

// Environment variables for testing (nilai non-rahasia khusus test).
process.env.NEXTAUTH_SECRET = 'test-secret';
process.env.AUTH_SECRET = 'test-secret';

// DB run worktree ini disiapkan lane integration `scripts/test.ts` lewat
// `tests/global-setup.ts` lalu dioper sebagai env (pengganti provide/inject
// Vitest). Lane unit tidak mengisinya, sehingga DATABASE_URL tidak disentuh.
const testDatabaseUrl = process.env.KINARA_TEST_DATABASE_URL;
if (testDatabaseUrl) process.env.DATABASE_URL = testDatabaseUrl;
// process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
