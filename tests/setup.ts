/**
 * Test Setup
 *
 * Global setup for all tests.
 */

import { beforeAll, afterAll, beforeEach, afterEach, inject } from 'vitest';
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

// Mock Prisma Client
export type MockPrismaContext = {
  prisma: DeepMockProxy<PrismaClient>;
};

export const createMockPrismaContext = (): MockPrismaContext => {
  return {
    prisma: mockDeep<PrismaClient>(),
  };
};

declare global {
  var testUserId: string;
  var testOrgId: string;
  var testPegawaiId: string;
}

global.testUserId = 'test-user-id';
global.testOrgId = 'test-org-id';
global.testPegawaiId = 'test-pegawai-id';

beforeAll(() => {
  // Setup before all tests
  console.log('🧪 Starting test suite...');
});

afterAll(() => {
  // Cleanup after all tests
  console.log('✅ Test suite completed');
});

beforeEach(() => {
  // Reset mocks before each test
});

afterEach(() => {
  // Cleanup after each test
});

// Environment variables for testing
process.env.NEXTAUTH_SECRET = 'test-secret';

// DB run worktree ini dari globalSetup (`tests/global-setup.ts`). Config unit
// tidak punya globalSetup, sehingga nilainya kosong dan DATABASE_URL tidak disentuh.
const testDatabaseUrl = inject('kinaraTestDatabaseUrl');
if (testDatabaseUrl) process.env.DATABASE_URL = testDatabaseUrl;
// process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
