## 🧪 CRUD Testing Plan

> **Status**: 🔄 In Progress
> **Created**: 2026-02-12
> **Framework**: Vitest + Prisma
> **Coverage Target**: 80%+

---

## 📊 Testing Overview

### Test Structure

```
tests/
├── setup.ts                    # Global test setup
├── utils/
│   └── test-helpers.ts        # Test utilities & factories
└── api/
    ├── iku.test.ts            # ✅ IKU CRUD tests
    ├── rk-ketua.test.ts       # ⏳ RK Ketua tests
    ├── iki-ketua.test.ts      # ⏳ IKI Ketua tests
    ├── proyek.test.ts         # ✅ Proyek CRUD tests
    ├── rk-anggota.test.ts     # ⏳ RK Anggota tests
    ├── iki-anggota.test.ts    # ⏳ IKI Anggota tests
    ├── task-item.test.ts      # ✅ Task Item CRUD tests
    ├── tim.test.ts            # ✅ Tim CRUD tests
    ├── pegawai.test.ts        # ⏳ Pegawai tests
    ├── target-aspek.test.ts   # ⏳ Target Aspek tests
    └── authorization.test.ts  # ⏳ Authorization tests
```

---

## ✅ Completed Tests

### 1. IKU (Indikator Kinerja Utama)
**File**: `tests/api/iku.test.ts`
**Status**: ✅ Complete
**Test Count**: 18 tests

**Coverage**:
- ✅ CREATE: New IKU, duplicate code validation, invalid target
- ✅ READ: List all, filter by periode, empty list
- ✅ GET: By ID, non-existent IKU
- ✅ UPDATE: Name/description, target, partial update
- ✅ DELETE: Soft delete, cascade delete RK Ketua

### 2. Task Item
**File**: `tests/api/task-item.test.ts`
**Status**: ✅ Complete
**Test Count**: 22 tests

**Coverage**:
- ✅ CREATE: New task, all status types, invalid IKI Anggota
- ✅ READ: List all, filter by status, empty list
- ✅ GET: By ID, non-existent task
- ✅ UPDATE: Status, name/description, dates
- ✅ DELETE: Soft delete
- ✅ WORKFLOW: Status transitions (TODO → IN_PROGRESS → DONE, BLOCKED)

### 3. Tim (Team)
**File**: `tests/api/tim.test.ts`
**Status**: ✅ Complete
**Test Count**: 20 tests

**Coverage**:
- ✅ CREATE: New tim, without description, inactive tim
- ✅ READ: List all, filter by active status
- ✅ GET: By ID with anggota, non-existent tim
- ✅ UPDATE: Name/description, activate/deactivate
- ✅ DELETE: Soft delete
- ✅ ANGGOTA: Add member, add ketua, prevent duplicate, remove member

### 4. Proyek
**File**: `tests/api/proyek.test.ts`
**Status**: ✅ Complete
**Test Count**: 24 tests

**Coverage**:
- ✅ CREATE: New proyek, all status types, invalid dates
- ✅ READ: List all, filter by PIC, filter by status
- ✅ GET: By ID with relations, non-existent proyek
- ✅ UPDATE: Status transitions, name/description, dates, change PIC
- ✅ DELETE: Soft delete, cascade delete RK Anggota
- ✅ WORKFLOW: DRAFT → BERJALAN → SELESAI, cancel proyek

---

## ⏳ Pending Tests

### 5. RK Ketua
**File**: `tests/api/rk-ketua.test.ts`
**Priority**: 🔴 High
**Estimated**: 18 tests

**Test Cases**:
- [ ] CREATE: New RK Ketua with valid IKU and Tim
- [ ] CREATE: Fail with invalid IKU ID
- [ ] CREATE: Fail with invalid Tim ID
- [ ] CREATE: Duplicate code validation
- [ ] READ: List all RK Ketua
- [ ] READ: Filter by IKU
- [ ] READ: Filter by Tim
- [ ] READ: Filter by status (DRAFT, DIAJUKAN, DISETUJUI, REVISI, FINAL)
- [ ] GET: Single RK Ketua by ID
- [ ] GET: Non-existent RK Ketua
- [ ] UPDATE: Name and description
- [ ] UPDATE: Status from DRAFT to DIAJUKAN
- [ ] UPDATE: Status to DISETUJUI
- [ ] UPDATE: Partial update
- [ ] DELETE: Soft delete
- [ ] DELETE: Cascade delete IKI Ketua
- [ ] WORKFLOW: DRAFT → DIAJUKAN → DISETUJUI
- [ ] WORKFLOW: DIAJUKAN → REVISI → DIAJUKAN

### 6. IKI Ketua
**File**: `tests/api/iki-ketua.test.ts`
**Priority**: 🔴 High
**Estimated**: 16 tests

**Test Cases**:
- [ ] CREATE: New IKI Ketua with valid RK Ketua
- [ ] CREATE: With bobot (weight) 0-100
- [ ] CREATE: Fail with bobot > 100
- [ ] CREATE: Fail with invalid RK Ketua ID
- [ ] READ: List all IKI Ketua
- [ ] READ: Filter by RK Ketua
- [ ] READ: Calculate total bobot
- [ ] GET: Single IKI Ketua by ID
- [ ] GET: Non-existent IKI Ketua
- [ ] UPDATE: Name and description
- [ ] UPDATE: Bobot
- [ ] UPDATE: Partial update
- [ ] DELETE: Soft delete
- [ ] DELETE: Cascade delete Proyek
- [ ] VALIDATION: Total bobot should not exceed 100%
- [ ] VALIDATION: Bobot distribution across IKI Ketua

### 7. RK Anggota
**File**: `tests/api/rk-anggota.test.ts`
**Priority**: 🔴 High
**Estimated**: 20 tests

**Test Cases**:
- [ ] CREATE: New RK Anggota with valid Proyek and Pegawai
- [ ] CREATE: Fail with invalid Proyek ID
- [ ] CREATE: Fail with invalid Pegawai ID
- [ ] CREATE: Duplicate code validation
- [ ] CREATE: Authorization - Ketua Tim can create for team members
- [ ] CREATE: Authorization - Anggota can create for self
- [ ] CREATE: Authorization - Fail for other team's member
- [ ] READ: List all RK Anggota
- [ ] READ: Filter by Proyek
- [ ] READ: Filter by Pegawai
- [ ] READ: Filter by status
- [ ] GET: Single RK Anggota by ID
- [ ] GET: Non-existent RK Anggota
- [ ] UPDATE: Name and description
- [ ] UPDATE: Status transitions
- [ ] UPDATE: Authorization checks
- [ ] DELETE: Soft delete
- [ ] DELETE: Cascade delete IKI Anggota
- [ ] DELETE: Authorization checks
- [ ] WORKFLOW: Status transitions

### 8. IKI Anggota
**File**: `tests/api/iki-anggota.test.ts`
**Priority**: 🔴 High
**Estimated**: 18 tests

**Test Cases**:
- [ ] CREATE: New IKI Anggota with valid RK Anggota
- [ ] CREATE: With bobot (weight) 0-100
- [ ] CREATE: Fail with bobot > 100
- [ ] CREATE: Authorization checks
- [ ] READ: List all IKI Anggota
- [ ] READ: Filter by RK Anggota
- [ ] READ: Calculate total bobot
- [ ] GET: Single IKI Anggota by ID
- [ ] GET: Non-existent IKI Anggota
- [ ] UPDATE: Name and description
- [ ] UPDATE: Bobot
- [ ] UPDATE: Authorization checks
- [ ] DELETE: Soft delete
- [ ] DELETE: Cascade delete Task Items
- [ ] DELETE: Authorization checks
- [ ] VALIDATION: Total bobot should not exceed 100%
- [ ] VALIDATION: Bobot distribution
- [ ] AUTHORIZATION: Ketua vs Anggota access

### 9. Pegawai
**File**: `tests/api/pegawai.test.ts`
**Priority**: 🟡 Medium
**Estimated**: 16 tests

**Test Cases**:
- [ ] CREATE: New pegawai with valid data
- [ ] CREATE: With all jenisJabatan types
- [ ] CREATE: Duplicate NIP validation
- [ ] CREATE: Invalid email format
- [ ] READ: List all pegawai
- [ ] READ: Filter by organizationId
- [ ] READ: Filter by unitKerjaId
- [ ] READ: Filter by status (AKTIF, CUTI, PENSIUN, etc.)
- [ ] GET: Single pegawai by ID
- [ ] GET: Non-existent pegawai
- [ ] UPDATE: Profile information
- [ ] UPDATE: Status changes
- [ ] UPDATE: Unit kerja transfer
- [ ] DELETE: Soft delete
- [ ] DELETE: Cascade effects
- [ ] AUTHORIZATION: Admin only access

### 10. Target Aspek (Polymorphic)
**File**: `tests/api/target-aspek.test.ts`
**Priority**: 🟡 Medium
**Estimated**: 20 tests

**Test Cases**:
- [ ] CREATE: Target Aspek for IKU
- [ ] CREATE: Target Aspek for IKI Ketua
- [ ] CREATE: Target Aspek for IKI Anggota
- [ ] CREATE: All aspect types (KUANTITAS, KUALITAS, WAKTU, BIAYA)
- [ ] CREATE: Fail with invalid owner type
- [ ] READ: List all Target Aspek
- [ ] READ: Filter by ownerType
- [ ] READ: Filter by ownerId
- [ ] READ: Filter by aspect type
- [ ] GET: Single Target Aspek by ID
- [ ] GET: Non-existent Target Aspek
- [ ] UPDATE: Target value
- [ ] UPDATE: Satuan (unit)
- [ ] UPDATE: Description
- [ ] DELETE: Soft delete
- [ ] DELETE: Cascade on owner delete
- [ ] POLYMORPHIC: Verify correct owner resolution
- [ ] POLYMORPHIC: Multiple aspects per owner
- [ ] VALIDATION: Target value > 0
- [ ] VALIDATION: Required satuan field

---

## 🔐 Authorization Tests

### 11. Authorization & Access Control
**File**: `tests/api/authorization.test.ts`
**Priority**: 🔴 Critical
**Estimated**: 25 tests

**Test Cases**:
- [ ] IKU: PPK only access
- [ ] IKU: Non-PPK cannot create
- [ ] IKU: Non-PPK cannot update
- [ ] IKU: Non-PPK cannot delete
- [ ] RK Ketua: Ketua Tim can access
- [ ] RK Ketua: Anggota Tim read-only
- [ ] RK Ketua: Non-member cannot access
- [ ] Proyek: Ketua Tim full access
- [ ] Proyek: Anggota Tim read-only
- [ ] RK Anggota: Ketua Tim can manage all team members
- [ ] RK Anggota: Anggota can manage own only
- [ ] RK Anggota: Cannot access other team's data
- [ ] IKI Anggota: Ketua Tim can manage all
- [ ] IKI Anggota: Anggota can manage own only
- [ ] Task Item: Ketua Tim can manage all team tasks
- [ ] Task Item: Anggota can manage own tasks only
- [ ] Task Item: Cannot view other team's tasks
- [ ] Pegawai: Admin (PPK/ADMIN_HR) only access
- [ ] Pegawai: Regular user cannot create
- [ ] Pegawai: Regular user cannot update
- [ ] Session: Valid session required
- [ ] Session: Expired session rejected
- [ ] Session: Invalid token rejected
- [ ] Hierarchy: Check parent resource ownership
- [ ] Hierarchy: Traverse up to verify team membership

---

## 🚀 Integration Tests

### 12. End-to-End Workflows
**File**: `tests/integration/workflows.test.ts`
**Priority**: 🟢 Nice to Have
**Estimated**: 12 tests

**Test Cases**:
- [ ] Complete hierarchy creation (IKU → Proyek → Task)
- [ ] Cascade delete from top (IKU deletes all children)
- [ ] Status workflow (DRAFT → FINAL)
- [ ] Multi-team scenario
- [ ] Bobot calculation across levels
- [ ] Team member changes and access
- [ ] Period activation/deactivation
- [ ] Performance target achievement
- [ ] Bulk operations
- [ ] Data migration scenarios
- [ ] Reporting aggregations
- [ ] Search and filtering

---

## 📦 Test Dependencies

Add to `package.json`:

```json
{
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@vitest/ui": "^2.1.8",
    "vitest": "^2.1.8",
    "vitest-mock-extended": "^2.0.0"
  }
}
```

---

## 🎯 Running Tests

### All Tests
```bash
npm test
```

### Watch Mode
```bash
npm test -- --watch
```

### UI Mode
```bash
npm run test:ui
```

### Specific File
```bash
npm test tests/api/iku.test.ts
```

### With Coverage
```bash
npm test -- --coverage
```

### Filter by Test Name
```bash
npm test -- -t "should create"
```

---

## 📊 Test Coverage Goals

| Feature | Target | Current | Status |
|---------|--------|---------|--------|
| IKU | 80% | 100% | ✅ |
| RK Ketua | 80% | 0% | ⏳ |
| IKI Ketua | 80% | 0% | ⏳ |
| Proyek | 80% | 100% | ✅ |
| RK Anggota | 80% | 0% | ⏳ |
| IKI Anggota | 80% | 0% | ⏳ |
| Task Item | 80% | 100% | ✅ |
| Tim | 80% | 100% | ✅ |
| Pegawai | 80% | 0% | ⏳ |
| Target Aspek | 80% | 0% | ⏳ |
| Authorization | 90% | 0% | ⏳ |
| **Overall** | **80%** | **40%** | 🔄 |

---

## 🏗️ Test Database Setup

### Prerequisites

1. **Separate Test Database**:
   ```bash
   # .env.test
   DATABASE_URL="postgresql://user:pass@localhost:5432/cakep_test"
   ```

2. **Run Migrations**:
   ```bash
   DATABASE_URL=$DATABASE_URL_TEST npx prisma migrate deploy
   ```

3. **Reset Database** (before tests):
   ```bash
   DATABASE_URL=$DATABASE_URL_TEST npx prisma migrate reset --force
   ```

### Test Data Strategy

- ✅ Use `test-helpers.ts` factories
- ✅ Clean up after each test file
- ✅ Transaction rollback for isolation
- ❌ Don't share data between tests
- ❌ Don't rely on execution order

---

## 🐛 Debugging Tests

### Enable Verbose Output
```bash
npm test -- --reporter=verbose
```

### Debug Single Test
```typescript
it.only('should create IKU', async () => {
  // This test runs alone
});
```

### Skip Failing Test
```typescript
it.skip('broken test', async () => {
  // Skipped temporarily
});
```

### Inspect Prisma Queries
```typescript
const prisma = new PrismaClient({
  log: ['query', 'error', 'warn'],
});
```

---

## 📝 Test Checklist

Before committing new tests:

- [ ] Tests follow naming convention: `should <action> <expected result>`
- [ ] All assertions use descriptive matchers
- [ ] Test data cleaned up in `afterAll` or `afterEach`
- [ ] No hardcoded IDs or dates
- [ ] Error cases tested
- [ ] Authorization tested
- [ ] Edge cases covered
- [ ] No console.log left behind
- [ ] Tests run in CI/CD pipeline

---

## 🎯 Next Steps

### Week 1
1. ✅ Complete RK Ketua tests
2. ✅ Complete IKI Ketua tests
3. ✅ Complete RK Anggota tests

### Week 2
4. ✅ Complete IKI Anggota tests
5. ✅ Complete Pegawai tests
6. ✅ Complete Target Aspek tests

### Week 3
7. ✅ Complete Authorization tests
8. ✅ Integration tests
9. ✅ Achieve 80%+ coverage

---

**Last Updated**: 2026-02-12
**Next Review**: After completing pending tests
