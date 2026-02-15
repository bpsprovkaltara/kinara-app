# Testing Guide

Comprehensive guide for running and writing tests in CaKEP application.

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Setup Test Environment

```bash
# Copy test environment template
cp .env.test.example .env.test

# Update DATABASE_URL in .env.test to point to your test database
# Example: postgresql://user:pass@localhost:5432/cakep_test
```

### 3. Setup Test Database

```bash
# Make script executable
chmod +x scripts/test-setup.sh

# Run setup
./scripts/test-setup.sh
```

Or manually:

```bash
# Install test dependencies
npm install --save-dev vitest-mock-extended @types/node

# Run migrations on test database
DATABASE_URL="postgresql://user:pass@localhost:5432/cakep_test" npx prisma migrate deploy

# Generate Prisma client
npx prisma generate
```

### 4. Run Tests

```bash
# Run all tests
npm test

# Watch mode (re-runs on file changes)
npm test -- --watch

# UI mode (interactive browser UI)
npm run test:ui

# With coverage report
npm test -- --coverage

# Run specific test file
npm test tests/api/iku.test.ts

# Run tests matching pattern
npm test -- -t "should create"
```

---

## Test Structure

```
tests/
├── setup.ts                    # Global test configuration
├── utils/
│   └── test-helpers.ts        # Test utilities and factories
└── api/
    ├── iku.test.ts            # ✅ IKU CRUD tests
    ├── task-item.test.ts      # ✅ Task Item tests
    ├── tim.test.ts            # ✅ Tim tests
    ├── proyek.test.ts         # ✅ Proyek tests
    ├── rk-ketua.test.ts       # ⏳ TODO
    ├── iki-ketua.test.ts      # ⏳ TODO
    ├── rk-anggota.test.ts     # ⏳ TODO
    ├── iki-anggota.test.ts    # ⏳ TODO
    ├── pegawai.test.ts        # ⏳ TODO
    ├── target-aspek.test.ts   # ⏳ TODO
    └── authorization.test.ts  # ⏳ TODO
```

---

## Writing Tests

### Test Template

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { createTestHierarchy, cleanupTestData } from '../utils/test-helpers';
import { CreateXXXUseCase } from '@/core/use-cases/xxx/CreateXXX';
import { PrismaXXXRepository } from '@/infrastructure/database/repositories/PrismaXXXRepository';

const prisma = new PrismaClient();
let testData: any;

describe('XXX CRUD Operations', () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    testData = await createTestHierarchy(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  describe('CREATE - XXX', () => {
    it('should create new XXX successfully', async () => {
      const repository = new PrismaXXXRepository(prisma);
      const useCase = new CreateXXXUseCase(repository);

      const result = await useCase.execute({
        // ... test data
      });

      expect(result.success).toBe(true);
      expect(result.xxx).toBeDefined();
    });
  });

  // More test groups...
});
```

### Test Naming Convention

```typescript
// ✅ Good
it('should create IKU with valid data', async () => {});
it('should fail to create IKU with duplicate code', async () => {});
it('should update IKU name successfully', async () => {});

// ❌ Bad
it('test 1', async () => {});
it('create', async () => {});
it('should work', async () => {});
```

### Using Test Helpers

```typescript
import { createTestHierarchy, createTestIKU } from '../utils/test-helpers';

// Create complete test hierarchy
const testData = await createTestHierarchy(prisma);
// Returns: { user, org, pegawai, tim, periode, iku, rkKetua, ikiKetua, proyek }

// Create specific entity
const iku = await createTestIKU(prisma, orgId, periodeId, {
  code: 'IKU-CUSTOM-01',
  name: 'Custom IKU',
});
```

---

## Test Coverage

### View Coverage Report

```bash
# Generate coverage report
npm test -- --coverage

# Open HTML report
open coverage/index.html
```

### Coverage Targets

| Feature | Target | Current |
|---------|--------|---------|
| Overall | 80% | 40% |
| IKU | 80% | 100% |
| Task Item | 80% | 100% |
| Tim | 80% | 100% |
| Proyek | 80% | 100% |

---

## Common Issues & Solutions

### Issue 1: "Database connection failed"

**Solution**:
- Check DATABASE_URL in `.env.test`
- Ensure PostgreSQL is running
- Verify test database exists
- Run migrations: `npx prisma migrate deploy`

### Issue 2: "PrismaClientKnownRequestError: Unique constraint failed"

**Solution**:
- Clean up test data between tests
- Use unique codes/emails in test data
- Call `cleanupTestData(prisma)` in `afterAll`

### Issue 3: "Cannot find module '@/...'"

**Solution**:
- Ensure `vitest.config.ts` has correct path aliases
- Run `npm install` to update dependencies
- Check `tsconfig.json` paths match

### Issue 4: "Tests are slow"

**Solution**:
- Use test database on SSD
- Run tests in parallel: `npm test -- --threads`
- Mock external services
- Optimize Prisma queries

### Issue 5: "Test hanging/timeout"

**Solution**:
- Increase timeout: `it('...', async () => {}, { timeout: 10000 })`
- Ensure `prisma.$disconnect()` in `afterAll`
- Check for unclosed database connections

---

## Best Practices

### ✅ DO

- Clean up test data in `afterAll` hooks
- Use descriptive test names
- Test both success and error cases
- Test authorization/permissions
- Use factories from `test-helpers.ts`
- Mock external services (email, SMS, etc.)
- Run tests before committing
- Maintain 80%+ code coverage

### ❌ DON'T

- Share data between tests
- Rely on test execution order
- Use production database for testing
- Hardcode IDs or timestamps
- Leave `console.log` in tests
- Skip error case testing
- Commit failing tests
- Test implementation details

---

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: cakep_test
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 5432:5432

    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run migrations
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/cakep_test
        run: npx prisma migrate deploy

      - name: Generate Prisma Client
        run: npx prisma generate

      - name: Run tests
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/cakep_test
        run: npm test -- --coverage

      - name: Upload coverage
        uses: codecov/codecov-action@v3
```

---

## Advanced Testing

### Testing Authorization

```typescript
it('should prevent non-PPK from creating IKU', async () => {
  // Create non-PPK user
  const regularUser = await createTestUser(prisma, {
    email: 'regular@example.com',
  });

  const orgMember = await prisma.organizationMember.create({
    data: {
      userId: regularUser.id,
      organizationId: testData.org.id,
      role: 'PEGAWAI', // Not PPK
      isActive: true,
    },
  });

  // Attempt to create IKU (should fail)
  const repository = new PrismaIKURepository(prisma);
  const useCase = new CreateIKUUseCase(repository);

  const result = await useCase.execute({
    organizationId: testData.org.id,
    periodeKinerjaId: testData.periode.id,
    code: 'IKU-UNAUTHORIZED',
    name: 'Unauthorized IKU',
    target: 100,
  });

  expect(result.success).toBe(false);
  expect(result.error).toContain('permission');
});
```

### Testing Cascade Deletes

```typescript
it('should cascade delete child records', async () => {
  // Create parent and child
  const iku = await createTestIKU(prisma, testData.org.id, testData.periode.id);

  const rkKetua = await prisma.rKKetua.create({
    data: {
      ikuId: iku.id,
      timId: testData.tim.id,
      code: 'RKK-CASCADE',
      name: 'Cascade Test',
      status: 'DRAFT',
    },
  });

  // Delete parent
  const repository = new PrismaIKURepository(prisma);
  const useCase = new DeleteIKUUseCase(repository);
  await useCase.execute(iku.id);

  // Verify child deleted
  const deletedChild = await prisma.rKKetua.findFirst({
    where: { id: rkKetua.id, deletedAt: null },
  });

  expect(deletedChild).toBeNull();
});
```

---

## Resources

- [Vitest Documentation](https://vitest.dev/)
- [Prisma Testing Guide](https://www.prisma.io/docs/guides/testing)
- [Testing Best Practices](https://kentcdodds.com/blog/common-mistakes-with-react-testing-library)

---

## Contributing

When adding new tests:

1. Follow existing test structure
2. Use `test-helpers.ts` factories
3. Add test cases to `TESTING-PLAN.md`
4. Ensure tests pass locally
5. Update coverage targets
6. Document any new patterns

---

**Last Updated**: 2026-02-12
