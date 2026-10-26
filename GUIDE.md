# GUIDE — Cheat sheet pengembangan aplikasi

Dokumen ini menggabungkan panduan **setup lokal**, **testing otomatis (Vitest)**, dan **uji manual fitur tertentu**. Gunakan sebagai referensi cepat saat mengembangkan proyek ini. Untuk **arsitektur sistem** (layer, alur, authorization, status pilot V2), lihat **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)**.

**Paket manajer**: proyek memakai **pnpm** (lihat `packageManager` di `package.json`). Perintah di bawah memakai `pnpm`; setara dengan `npm run` jika Anda memakai npm.

---

## Daftar isi

1. [Bagian 1 — Pengembangan lokal (tanpa Docker)](#bagian-1--pengembangan-lokal-tanpa-docker)
2. [Bagian 2 — Panduan testing otomatis](#bagian-2--panduan-testing-otomatis)
3. [Bagian 3 — Uji manual: hapus anggota dari tim](#bagian-3--uji-manual-hapus-anggota-dari-tim)

---

## Bagian 1 — Pengembangan lokal (tanpa Docker)

Panduan ini untuk menjalankan proyek **Next.js 16 + Prisma + PostgreSQL** di mesin lokal **tanpa Docker**, untuk **macOS** dan **Windows**.

Development dan test wajib memakai PostgreSQL yang terpasang pada host. `docker-compose.yml` hanya untuk infrastruktur production/staging dan tidak dipakai dalam setup lokal.

---

## Ringkasan kebutuhan


| Kebutuhan      | Catatan                                                                                                    |
| -------------- | ---------------------------------------------------------------------------------------------------------- |
| **Node.js**    | **22.x LTS** (sesuai README proyek).                                                                       |
| **pnpm**       | Proyek memakai `pnpm@10.30.0` (lihat `package.json` → `packageManager`).                                   |
| **PostgreSQL** | **16** disarankan. Install pada host dan buat database `kinara` serta `kinara_test`. |


---

## macOS

### Node.js & pnpm

- Install Node **22 LTS** dari [nodejs.org](https://nodejs.org) atau lewat **nvm** / **fnm**.
- Aktifkan pnpm dengan Corepack (disarankan):

```bash
corepack enable
corepack prepare pnpm@10.30.0 --activate
```

### PostgreSQL tanpa Docker

Pilih salah satu:

- **Homebrew:** `brew install postgresql@16`, lalu ikuti petunjuk `brew` untuk menjalankan service (misalnya `brew services start postgresql@16`).
- **Postgres.app:** unduh dari [postgresapp.com](https://postgresapp.com), jalankan server dari menu aplikasi.

Buat user dan database agar cocok dengan `.env.example` (contoh: user `postgres`, password `postgres`, database `kinara`), atau ubah `DATABASE_URL` sesuai kredensial lokal Anda.

Format URL Prisma:

`postgresql://USER:PASSWORD@HOST:PORT/NAMA_DB?schema=public`

Contoh selaras default proyek (jika kredensial sama seperti di `.env.example`):

`postgresql://postgres:postgres@localhost:5432/kinara?schema=public`

---

## Windows

### Node.js & pnpm

- Install **Node.js 22 LTS** (installer resmi) atau **nvm-windows**.
- Di **PowerShell** atau **Terminal**:

```powershell
corepack enable
corepack prepare pnpm@10.30.0 --activate
```

### PostgreSQL tanpa Docker

- Install **PostgreSQL 16** lewat installer dari [postgresql.org/download/windows](https://www.postgresql.org/download/windows/) atau `winget` / Chocolatey.
- Catat **password** user `postgres` (atau user lain) saat instalasi.
- Buat database `kinara`, misalnya lewat **pgAdmin** atau `psql`:

```sql
CREATE DATABASE kinara;
```

Sesuaikan `DATABASE_URL` di `.env` dengan user, password, host (`localhost`), dan port (biasanya `5432`).

---

## Langkah bersama (macOS & Windows)

Jalankan dari root folder repository.

### 1. Dependensi

```bash
pnpm install
```

### 2. Environment

```bash
cp .env.example .env
```

Edit `.env`:

- `**DATABASE_URL**` — sesuai PostgreSQL lokal Anda.
- `**NEXTAUTH_SECRET**` — string acak kuat, misalnya:

```bash
openssl rand -base64 32
```

- `**NEXTAUTH_URL**` — untuk lokal biasanya `http://localhost:3000`.
- `**UPLOAD_DIR**` — default `./uploads` biasanya cukup (Node menormalisasi path di Windows).
- `**FIREBASE_SERVICE_ACCOUNT**` — JSON service account Firebase Admin dalam base64;
  rahasia backend ini tidak boleh memakai prefix `NEXT_PUBLIC_` atau dikomit.

### 3. Database & Prisma

```bash
pnpm run db:generate
pnpm run db:migrate
pnpm run db:seed
```

- `db:migrate` menerapkan migration ke database yang ditunjuk `DATABASE_URL`.
- `db:seed` mengisi data contoh.

### 4. Jalankan aplikasi

```bash
pnpm dev
```

Buka **[http://localhost:3000](http://localhost:3000)**.

---

## Tutorial setup database (step-by-step)

Bagian ini khusus untuk menyiapkan database dari nol sampai siap dipakai aplikasi.

### 1. Pastikan PostgreSQL berjalan

Gunakan salah satu perintah berikut untuk memastikan service aktif:

```bash
pg_isready -h localhost -p 5432
```

Jika belum berjalan:

- **macOS (Homebrew):** `brew services start postgresql@16`
- **Windows:** jalankan service PostgreSQL dari Services atau installer stack PostgreSQL.

### 2. Buat database aplikasi

Masuk ke `psql` lalu buat database:

```bash
psql -U postgres
```

```sql
CREATE DATABASE kinara;
```

Alternatif satu baris:

```bash
createdb -U postgres kinara
```

### 3. Konfigurasi connection string di `.env`

Pastikan nilai `DATABASE_URL` sesuai database lokal:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/kinara?schema=public"
```

Sesuaikan `user`, `password`, `host`, `port`, dan `database` jika setup lokal Anda berbeda.

### 4. Generate Prisma Client

```bash
pnpm run db:generate
```

Perintah ini wajib dijalankan setelah perubahan schema Prisma atau pertama kali setup.

### 5. Jalankan migration

```bash
pnpm run db:migrate
```

Perintah ini akan membuat struktur tabel berdasarkan folder migration di project.

### 6. Isi data awal (seed)

```bash
pnpm run db:seed
```

Setelah seed selesai, Anda bisa login memakai akun contoh di section **Akun contoh setelah seed**.

### 7. Verifikasi isi database (opsional)

Buka Prisma Studio:

```bash
pnpm run db:studio
```

Lalu cek apakah tabel seperti `users`, `organizations`, `tim`, `iku`, dan relasinya sudah terisi.

### 8. Troubleshooting cepat database

- Jika koneksi gagal, cek kembali `DATABASE_URL` dan pastikan PostgreSQL aktif.
- Jika tabel belum muncul, ulangi `pnpm run db:migrate`.
- Jika Prisma client error, ulangi `pnpm run db:generate`.
- Jika data contoh kosong, ulangi `pnpm run db:seed`.

---

## Akun contoh setelah seed


| Peran       | Email                 | Password    |
| ----------- | --------------------- | ----------- |
| Admin (PPK) | `admin@kinara.dev`   | `admin` |
| Ketua tim 1 | `ketua1@kinara.dev`  | `ketua1` |
| Ketua tim 2 | `ketua2@kinara.dev`  | `ketua2` |
| Ketua tim 3 | `ketua3@kinara.dev`  | `ketua3` |
| Ketua tim 4 | `ketua4@kinara.dev`  | `ketua4` |
| Anggota 1-12 | `anggota1@kinara.dev` sampai `anggota12@kinara.dev` | sesuai email, mis. `anggota1` |


---

## Dokumentasi kode (developer & AI)

Standar komentar/JSDoc agar kode mudah dibaca tim:

- **Panduan**: `docs/CODE_DOCUMENTATION.md`
- **Rule Cursor** (selalu aktif): `.cursor/rules/code-documentation.mdc`
- **Agent lain**: `AGENTS.md` + bagian Dokumentasi Kode di `CLAUDE.md`
- **Hook Cursor**: setelah edit file di `src/`, `.cursor/hooks.json` mengingatkan agent mengecek dokumentasi

Singkatnya: komentar **Bahasa Indonesia** untuk konteks non-obvious; identifier tetap **Bahasa Inggris**; JSDoc untuk export publik.

**Menambah header ke file baru** (idempotent — melewati file yang sudah punya `/**`):

```bash
pnpm run docs:annotate          # header modul per file src/
pnpm run docs:annotate:exports  # JSDoc singkat pada export publik
```

---

## Perintah berguna


| Perintah              | Fungsi                             |
| --------------------- | ---------------------------------- |
| `pnpm run dev`        | Server pengembangan (port 3000)    |
| `pnpm run lint`       | ESLint                             |
| `pnpm run type-check` | `tsc --noEmit`                     |
| `pnpm test`           | Vitest                             |
| `pnpm run db:studio`  | Prisma Studio (biasanya port 5555) |
| `pnpm run push:test`  | Smoke test FCM terjaga environment |

Smoke test FCM hanya boleh dijalankan dari environment backend tepercaya:

```bash
PUSH_TEST_ENABLED=true PUSH_TEST_PEGAWAI_ID="<uuid-pegawai>" pnpm run push:test
```

CLI hanya mencetak jumlah agregat dan tidak pernah mencetak target atau device token.


### Master data, Bahan, dan KIPAPP

#### API Wilayah & Jabatan (CRUD)

| Resource | List/Create | Detail |
|----------|-------------|--------|
| Wilayah | `GET/POST /api/v1/wilayah` | `GET/PATCH/DELETE /api/v1/wilayah/[id]` |
| Jabatan | `GET/POST /api/v1/jabatan` | `GET/PATCH/DELETE /api/v1/jabatan/[id]` |

- **GET**: semua user terautentikasi.
- **POST/PATCH/DELETE**: role **PPK** atau **ADMIN_HR** (`hasAdminRole`).

Filter Wilayah: `jenis`, `parentId`, `search`, `page`, `limit`.  
Filter Jabatan: `search`, `jenisJabatan`, `isActive`, `page`, `limit`.

#### Library Bahan

| Endpoint | Fungsi |
|----------|--------|
| `GET/POST /api/v1/bahan` | Library per `unitKerjaId` |
| `GET/PATCH/DELETE /api/v1/bahan/[id]` | Kelola entri library |
| `GET/POST /api/v1/proyek/[id]/bahan` | Lampirkan ke proyek |
| `DELETE .../bahan/[bahanId]` | Lepas dari proyek |
| `GET/POST /api/v1/kegiatan/[id]/bahan` | Lampirkan ke kegiatan |

UI: `/bahan` (library), tab **Bahan** di detail proyek, tab **Bahan** di dialog edit kegiatan (`/kegiatan`).

#### Import KIPAPP (manual, API)

```bash
# Import tim matriks (fixture contoh)
curl -X POST http://localhost:3000/api/v1/integrations/kipapp/import \
  -H "Content-Type: application/json" \
  -H "Cookie: <session>" \
  -d '{"scope":"tim_matriks","payload":<JSON>}'

# Daftar batch
curl http://localhost:3000/api/v1/integrations/kipapp/batches

# Replay transform dari raw payload
curl -X POST http://localhost:3000/api/v1/integrations/kipapp/raw-payloads/<id>/reprocess
```

Scope yang didukung: `tim_matriks`, `proyek`, `rk_proyek`. Idempotensi via hash payload (`kipapp_raw_payload.payload_hash`).

Setelah `pnpm run db:seed`, master Wilayah Kaltara dan mapping Jabatan KIPAPP terisi otomatis (`prisma/seeds/wilayah-kaltara.ts`, `jabatan-kipapp-mapping.ts`).

#### Future work (belum diimplementasikan)

- UI **`/admin/kipapp`** — upload JSON, riwayat batch, replay dari browser.
- **Sync mechanism (Plan B)** — fetch otomatis dari API KIPAPP + scheduler; lihat `docs/plan/2026-05-22-kipapp-sync-mechanism.md`.

---

### Arsitektur V2

Ringkasan praktis di bawah melengkapi narasi di **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** (sumber tunggal untuk struktur layer dan status rollout).

- Tambah typed error baru di `src/application/errors/` dengan turunan `AppError`.
- Map typed error ke HTTP lewat `src/interface-adapters/http/map-error-to-http.ts`.
- Bungkus handler route dengan `withErrorMapping()` dari `src/interface-adapters/http/with-error-mapping.ts`.
- Gunakan helper response di `src/interface-adapters/http/api-response.ts`:
  - `ok(data, meta?)`
  - `created(data)`
  - `noContent()`
- Untuk domain baru, centralize wiring dependency di `src/application/composition/<domain>.ts`.
- Untuk authorization lintas hierarki, letakkan logic di `src/application/policies/` (bukan `src/shared/utils`).

---

## Testing & Redis (opsional)

- Untuk **test**, lihat `.env.test.example` — salin ke `.env.test` dan sesuaikan database test. `REDIS_URL` di sana opsional untuk beberapa skenario tes.
- Menjalankan **aplikasi dev** umumnya tidak memerlukan Redis kecuali ada fitur yang secara eksplisit membutuhkannya di jalur utama.

---

## Troubleshooting pengembangan lokal


| Masalah                     | Tindakan                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------ |
| Prisma client tidak sinkron | `pnpm run db:generate`                                                                     |
| Port 3000 sudah dipakai     | **macOS:** `lsof -ti:3000                                                                  |
| Koneksi database gagal      | Pastikan service PostgreSQL berjalan, `DATABASE_URL` benar (user, password, nama DB, port) |
| Auth tidak berfungsi        | Periksa `NEXTAUTH_SECRET` dan `NEXTAUTH_URL` (harus cocok dengan URL di browser)           |


---

## Alternatif: npm

Jika tidak memakai pnpm, Anda bisa menjalankan skrip yang sama dengan `npm run <script>` (misalnya `npm run dev`), tetap disarankan mengikuti versi pnpm di `packageManager` untuk konsistensi tim.

---

## Bagian 2 — Panduan testing otomatis

> **Framework**: Vitest 2.x + Prisma 6 + vitest-mock-extended
> **Coverage Target**: 80%+ per domain, 90%+ authorization
> **Current Status**: 4/11 test suites selesai (84/231 tests)

---

## Daftar Isi

1. [Quick Start](#1-quick-start)
2. [Arsitektur Testing](#2-arsitektur-testing)
3. [Test Infrastructure](#3-test-infrastructure)
4. [Menulis Test Baru](#4-menulis-test-baru)
5. [Test Patterns & Conventions](#5-test-patterns--conventions)
6. [Domain Test Reference](#6-domain-test-reference)
7. [Authorization Testing](#7-authorization-testing)
8. [Integration Testing](#8-integration-testing)
9. [Running Tests](#9-running-tests)
10. [Debugging](#10-debugging)
11. [CI/CD Integration](#11-cicd-integration)
12. [Troubleshooting](#12-troubleshooting)
13. [Coverage Status](#13-coverage-status)
14. [Checklist & Best Practices](#14-checklist--best-practices)

---

## 1. Quick Start

### Prerequisites

- PostgreSQL 16 host-local sedang berjalan
- Node.js 22.x
- Dependencies terinstall (`pnpm install`)

### Setup Test Environment

```bash
# 1. Verifikasi PostgreSQL host-local dan buat database test
pg_isready -h localhost -p 5432
createdb kinara_test

# 2. Buat file environment test
cp .env.example .env.test
```

Edit `.env.test`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/kinara_test"
NEXTAUTH_SECRET="test-secret-key-minimum-32-chars-long"
NEXTAUTH_URL="http://localhost:3000"
NODE_ENV="test"
```

```bash
# 3. Buat test database & jalankan migration
createdb kinara_test  # atau via psql
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/kinara_test" pnpm exec prisma migrate deploy

# 4. Generate Prisma client
pnpm run db:generate

# 5. Jalankan semua test
pnpm test
```

### Run Cepat

```bash
pnpm test                              # Semua test
pnpm test tests/api/tim.test.ts        # Satu file
pnpm test -- -t "should create"        # By name pattern
pnpm test -- --coverage                # Dengan coverage report
pnpm run test:ui                       # Browser UI (Vitest UI)
```

---

## 2. Arsitektur Testing

### Strategi Testing

Kinara menggunakan **Use Case Testing** — test dilakukan pada level use case yang memanggil repository Prisma langsung ke test database. Ini memberikan keseimbangan antara:

- **Unit test murni** (mock semua dependency — terlalu banyak mock, kurang confidence)
- **E2E test** (test via HTTP — terlalu lambat, brittle)

```
┌─────────────────────────────────────────────────────┐
│  Test File (tests/api/<domain>.test.ts)              │
│                                                      │
│  ┌───────────────────────────────────────────────┐  │
│  │  Use Case (src/core/use-cases/<domain>/)      │  │
│  │  • Business logic ditest langsung             │  │
│  │  • Constructor injection repository           │  │
│  └───────────────┬───────────────────────────────┘  │
│                  │                                    │
│  ┌───────────────▼───────────────────────────────┐  │
│  │  Prisma Repository (real implementation)      │  │
│  │  • Actual database queries                    │  │
│  │  • Test database (kinara_test)                │  │
│  └───────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

### Test Levels


| Level               | Apa yang ditest                | Tools                     | Coverage          |
| ------------------- | ------------------------------ | ------------------------- | ----------------- |
| **Use Case**        | Business logic, validasi, CRUD | Vitest + Prisma (real DB) | Per domain        |
| **Authorization**   | Role-based access, hierarki    | Vitest + Prisma           | Cross-domain      |
| **Integration**     | End-to-end workflow, cascade   | Vitest + Prisma           | Full hierarchy    |
| **Unit** (opsional) | Entity validation, helpers     | Vitest + mock             | Utility functions |


### Struktur Direktori

```
tests/
├── setup.ts                          # Global setup (mock utilities, env vars)
├── utils/
│   └── test-helpers.ts               # Factory functions & cleanup
└── api/
    ├── tim.test.ts                   # ✅ 20 tests — Tim CRUD + Anggota
    ├── proyek.test.ts                # ✅ 24 tests — Proyek CRUD + Workflow
    ├── task-item.test.ts             # ✅ 22 tests — TaskItem CRUD + Workflow
    ├── iku.test.ts                   # ✅ 18 tests — IKU CRUD (di TESTING-PLAN)
    ├── rk-ketua.test.ts              # ⏳ Pending — 18 tests planned
    ├── rk-anggota.test.ts            # ⏳ Pending — 20 tests planned
    ├── iki-anggota.test.ts           # ⏳ Pending — 18 tests planned
    ├── pegawai.test.ts               # ⏳ Pending — 16 tests planned
    └── authorization.test.ts         # ⏳ Pending — 25 tests planned
```

---

## 3. Test Infrastructure

### 3.1 Vitest Configuration (`vitest.config.ts`)

```typescript
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,                        // describe, it, expect tanpa import
    setupFiles: ['./tests/setup.ts'],     // Global setup
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/**', '.next/**', 'tests/**', '**/*.config.ts', '**/types/**'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),  // Path alias sama dengan tsconfig
    },
  },
});
```

**Key points**:

- `globals: true` — `describe`, `it`, `expect` tersedia global tanpa import
- Path alias `@` → `./src` sehingga import pattern sama dengan kode produksi
- Coverage exclude: node_modules, .next, test files, config files

### 3.2 Global Setup (`tests/setup.ts`)

```typescript
import { beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended';
import { PrismaClient } from '@prisma/client';

// Tipe untuk mock Prisma (dipakai untuk unit test murni)
export type MockPrismaContext = {
  prisma: DeepMockProxy<PrismaClient>;
};

export const createMockPrismaContext = (): MockPrismaContext => {
  return { prisma: mockDeep<PrismaClient>() };
};

// Global test variables
global.testUserId = 'test-user-id';
global.testOrgId = 'test-org-id';
global.testPegawaiId = 'test-pegawai-id';

// Environment variables
process.env.NEXTAUTH_SECRET = 'test-secret';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/kinara_test';
```

**Dua mode testing**:

1. **Real DB** (dipakai saat ini): `new PrismaClient()` langsung ke test database
2. **Mock** (untuk unit test murni): `createMockPrismaContext()` — deep mock semua Prisma methods

### 3.3 Test Helpers (`tests/utils/test-helpers.ts`)

Factory functions untuk membuat test data:


| Function                                                                        | Output                | Dependencies                     |
| ------------------------------------------------------------------------------- | --------------------- | -------------------------------- |
| `createTestUser(prisma, overrides?)`                                            | User                  | —                                |
| `createTestOrganization(prisma, overrides?)`                                    | Organization          | —                                |
| `createTestPegawai(prisma, userId, orgId, overrides?)`                          | Pegawai + UnitKerja   | User, Organization               |
| `createTestTim(prisma, orgId, overrides?)`                                      | Tim                   | Organization                     |
| `createTestPeriode(prisma, orgId, overrides?)`                                  | PeriodeKinerja        | Organization                     |
| `createTestRKJPT(prisma, pegawaiId, orgId, periodeId, unitKerjaId, overrides?)` | RKJPT                 | Pegawai, Org, Periode, UnitKerja |
| `createTestIKIJPT(prisma, rkJptId, orgId, periodeId, overrides?)`               | IKIJPT                | RKJPT, Org, Periode              |
| `createTestHierarchy(prisma)`                                                   | Full hierarchy object | — (creates everything)           |
| `cleanupTestData(prisma)`                                                       | void                  | — (deletes everything)           |


`**createTestHierarchy`** adalah fungsi utama yang membuat data lengkap:

```typescript
const testData = await createTestHierarchy(prisma);
// Returns:
// {
//   user,       — Test user (email: test@example.com, password: Test123!)
//   org,        — Test organization (slug: test-org)
//   pegawai,    — Test pegawai (NIP: 199999999999999999, jabatan: Kepala)
//   tim,        — Test tim (name: Test Tim)
//   periode,    — PeriodeKinerja (2026, TAHUNAN, AKTIF)
//   unitKerja,  — UnitKerja (code: UK-TEST)
//   rkJpt,      — RKJPT (code: RKJPT-TEST-01)
//   ikiJpt,     — IKIJPT (code: IKIJPT-TEST-01, target: 100)
//   rkKetua,    — RKKetua (code: RKK-TEST-01, status: DRAFT)
//   proyek,     — Proyek (code: PRJ-TEST-01, status: DRAFT)
// }
```

`**cleanupTestData**` menghapus semua data dalam urutan yang benar (child-first):

```typescript
await cleanupTestData(prisma);
// Urutan: TaskItem → IKIAnggota → RKAnggota → Proyek → RKKetua →
//         IKIJPT → RKJPT → PeriodeKinerja → AnggotaTim → Tim →
//         Pegawai → UnitKerja → OrganizationMember → Organization → User
```

---

## 4. Menulis Test Baru

### 4.1 Template Test File

Gunakan template ini untuk membuat test file domain baru:

```typescript
/**
 * <Domain> API Tests
 *
 * Tests for <Domain> CRUD operations.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { createTestHierarchy, cleanupTestData } from '../utils/test-helpers';

// Import use cases
import { Create<Entity>UseCase } from '@/core/use-cases/<domain>/Create<Entity>';
import { List<Entity>UseCase } from '@/core/use-cases/<domain>/List<Entity>';
import { Get<Entity>UseCase } from '@/core/use-cases/<domain>/Get<Entity>';
import { Update<Entity>UseCase } from '@/core/use-cases/<domain>/Update<Entity>';
import { Delete<Entity>UseCase } from '@/core/use-cases/<domain>/Delete<Entity>';

// Import repository
import { Prisma<Entity>Repository } from '@/infrastructure/database/repositories/Prisma<Entity>Repository';

const prisma = new PrismaClient();
let testData: any;

describe('<Entity> CRUD Operations', () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    testData = await createTestHierarchy(prisma);
    // ... tambahan setup spesifik domain
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  // === CREATE ===
  describe('CREATE', () => {
    it('should create successfully with valid data', async () => {
      const repository = new Prisma<Entity>Repository(prisma);
      const useCase = new Create<Entity>UseCase(repository);

      const result = await useCase.execute({
        // ... required fields
      });

      expect(result.success).toBe(true);
      expect(result.<entity>).toBeDefined();
      expect(result.<entity>?.name).toBe('...');
    });

    it('should fail with invalid parent ID', async () => {
      const repository = new Prisma<Entity>Repository(prisma);
      const useCase = new Create<Entity>UseCase(repository);

      const result = await useCase.execute({
        parentId: 'invalid-id',
        // ...
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should fail with duplicate code', async () => {
      // ... test unique constraint
    });
  });

  // === READ (LIST) ===
  describe('READ - List', () => {
    beforeAll(async () => {
      // Create test data for list tests
    });

    it('should list all for parent', async () => {
      const repository = new Prisma<Entity>Repository(prisma);
      const useCase = new List<Entity>UseCase(repository);

      const result = await useCase.execute({
        filters: { parentId: testData.parent.id },
      });

      expect(result.success).toBe(true);
      expect(result.data.length).toBeGreaterThan(0);
      expect(result.total).toBeGreaterThan(0);
    });

    it('should filter by specific field', async () => {
      // ... test filter
    });

    it('should return empty for non-existent parent', async () => {
      // ... test empty result
    });
  });

  // === READ (GET SINGLE) ===
  describe('READ - Get Single', () => {
    it('should get by ID', async () => {
      // ...
    });

    it('should return error for non-existent ID', async () => {
      const repository = new Prisma<Entity>Repository(prisma);
      const useCase = new Get<Entity>UseCase(repository);

      const result = await useCase.execute('non-existent-id');

      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });
  });

  // === UPDATE ===
  describe('UPDATE', () => {
    it('should update fields', async () => {
      // Create → Update → Verify
    });

    it('should handle partial update', async () => {
      // ...
    });

    it('should fail for non-existent', async () => {
      // ...
    });
  });

  // === DELETE ===
  describe('DELETE', () => {
    it('should soft delete', async () => {
      // Create → Delete → Verify not found
    });

    it('should cascade delete children', async () => {
      // Create parent + children → Delete parent → Verify children gone
    });
  });

  // === WORKFLOW (jika ada status transitions) ===
  describe('WORKFLOW', () => {
    it('should allow typical status flow', async () => {
      // DRAFT → DIAJUKAN → DISETUJUI → FINAL
    });
  });
});
```

### 4.2 Step-by-Step: Tambah Test Domain Baru

**Contoh: Menambah test untuk RK Ketua**

**Step 1**: Buat file `tests/api/rk-ketua.test.ts`

**Step 2**: Import use cases dan repository:

```typescript
import { CreateRKKetuaUseCase } from '@/core/use-cases/rk-ketua/CreateRKKetua';
import { ListRKKetuaUseCase } from '@/core/use-cases/rk-ketua/ListRKKetua';
import { GetRKKetuaUseCase } from '@/core/use-cases/rk-ketua/GetRKKetua';
import { UpdateRKKetuaUseCase } from '@/core/use-cases/rk-ketua/UpdateRKKetua';
import { DeleteRKKetuaUseCase } from '@/core/use-cases/rk-ketua/DeleteRKKetua';
import { PrismaRKKetuaRepository } from '@/infrastructure/database/repositories/PrismaRKKetuaRepository';
```

**Step 3**: Setup test data. RK Ketua membutuhkan IKU + Tim, jadi extend hierarchy:

```typescript
let iku: any;

beforeAll(async () => {
  await cleanupTestData(prisma);
  testData = await createTestHierarchy(prisma);

  // RKKetua sudah dibuat oleh createTestHierarchy (testData.rkKetua)
  // Tapi kita bisa buat IKU tambahan jika perlu:
  iku = await prisma.iKU.create({
    data: {
      organizationId: testData.org.id,
      periodeId: testData.periode.id,
      timId: testData.tim.id,
      code: 'IKU-RKTEST-01',
      name: 'IKU for RK Ketua Test',
      target: 80,
    },
  });
});
```

**Step 4**: Tulis test cases mengikuti pola CREATE → READ → GET → UPDATE → DELETE → WORKFLOW.

**Step 5**: Run test:

```bash
pnpm test tests/api/rk-ketua.test.ts
```

### 4.3 Mapping Domain → Imports


| Domain         | Use Case Dir    | Repository                                           | Parent Data Needed     |
| -------------- | --------------- | ---------------------------------------------------- | ---------------------- |
| `iku`          | `iku/`          | `PrismaIKURepository`                                | org, periode, tim?     |
| `rk-ketua`     | `rk-ketua/`     | `PrismaRKKetuaRepository`                            | iku (via ikiJpt), tim  |
| `proyek`       | `proyek/`       | `PrismaProyekRepository`                             | rkKetua, pegawai (PIC) |
| `rk-anggota`   | `rk-anggota/`   | `PrismaRKAnggotaRepository`                          | proyek, pegawai        |
| `iki-anggota`  | `iki-anggota/`  | `PrismaIKIAnggotaRepository`                         | rkAnggota              |
| `task-item`    | `task-item/`    | `PrismaTaskItemRepository`                           | ikiAnggota             |
| `tim`          | `tim/`          | `PrismaTimRepository` + `PrismaAnggotaTimRepository` | org                    |
| `pegawai`      | `pegawai/`      | `PrismaPegawaiRepository`                            | user, org, unitKerja   |
| `organization` | `organization/` | `PrismaOrganizationRepository`                       | —                      |


---

## 5. Test Patterns & Conventions

### 5.1 Naming Convention

```typescript
// Format: should <action> <expected outcome>
it('should create a new proyek successfully', ...);
it('should fail with invalid RK Ketua ID', ...);
it('should filter tasks by status', ...);
it('should return error for non-existent tim', ...);
it('should cascade delete related RK Anggota', ...);
it('should allow typical task workflow', ...);
```

### 5.2 Describe Blocks Structure

```typescript
describe('<Entity> CRUD Operations', () => {    // Top-level: domain
  describe('CREATE - <Entity>', () => { ... });  // CRUD operation
  describe('READ - List <Entity>', () => { ... });
  describe('READ - Get Single <Entity>', () => { ... });
  describe('UPDATE - <Entity>', () => { ... });
  describe('DELETE - <Entity>', () => { ... });
  describe('<ENTITY> WORKFLOW - Status Transitions', () => { ... });
  describe('ANGGOTA TIM - Add/Remove Members', () => { ... }); // Domain-specific
});
```

### 5.3 Instantiation Pattern

Selalu instantiate repository dan use case di dalam test (bukan di beforeAll):

```typescript
// ✅ BENAR — fresh instance per test
it('should create successfully', async () => {
  const repository = new PrismaProyekRepository(prisma);
  const useCase = new CreateProyekUseCase(repository);
  const result = await useCase.execute({ ... });
});

// ❌ SALAH — shared instance bisa cause state issues
let useCase: CreateProyekUseCase;
beforeAll(() => {
  useCase = new CreateProyekUseCase(new PrismaProyekRepository(prisma));
});
```

### 5.4 Assertion Pattern

```typescript
// Success case
expect(result.success).toBe(true);
expect(result.<entity>).toBeDefined();
expect(result.<entity>?.field).toBe(expectedValue);

// Error case
expect(result.success).toBe(false);
expect(result.error).toBeDefined();
expect(result.error).toContain('not found');    // Partial match

// List assertions
expect(result.data.length).toBeGreaterThan(0);
expect(result.total).toBeGreaterThan(0);
result.data.forEach((item) => {
  expect(item.status).toBe('BERJALAN');          // Filter verification
});

// Soft delete verification
const deleted = await prisma.<model>.findFirst({
  where: { id: createdId, deletedAt: null },
});
expect(deleted).toBeNull();

// Date comparison
expect(result.<entity>?.endDate?.toISOString()).toBe(expected.toISOString());
```

### 5.5 Create-Then-Test Pattern

Untuk UPDATE dan DELETE, selalu buat data baru dulu, jangan pakai data shared:

```typescript
// ✅ BENAR — create fresh data, then test
it('should soft delete proyek', async () => {
  const repository = new PrismaProyekRepository(prisma);

  // Step 1: Create
  const createUseCase = new CreateProyekUseCase(repository);
  const created = await createUseCase.execute({ ... });

  // Step 2: Delete
  const deleteUseCase = new DeleteProyekUseCase(repository);
  const result = await deleteUseCase.execute(created.proyek!.id);
  expect(result.success).toBe(true);

  // Step 3: Verify
  const getUseCase = new GetProyekUseCase(repository);
  const getResult = await getUseCase.execute(created.proyek!.id);
  expect(getResult.success).toBe(false);
});

// ❌ SALAH — bergantung pada data dari test lain
it('should delete the proyek created earlier', async () => {
  // fragile! test sebelumnya bisa gagal
  const result = await deleteUseCase.execute(someSharedId);
});
```

### 5.6 Cascade Delete Testing

```typescript
it('should cascade delete related RK Anggota', async () => {
  const repository = new PrismaProyekRepository(prisma);

  // 1. Create parent
  const createUseCase = new CreateProyekUseCase(repository);
  const created = await createUseCase.execute({ ... });

  // 2. Create child manually via Prisma
  await prisma.rKAnggota.create({
    data: {
      proyekId: created.proyek!.id,
      pegawaiId: testData.pegawai.id,
      code: 'RKA-CASCADE',
      name: 'Cascade Test',
      status: 'DRAFT',
    },
  });

  // 3. Delete parent
  const deleteUseCase = new DeleteProyekUseCase(repository);
  await deleteUseCase.execute(created.proyek!.id);

  // 4. Verify child also deleted
  const child = await prisma.rKAnggota.findFirst({
    where: { proyekId: created.proyek!.id, deletedAt: null },
  });
  expect(child).toBeNull();
});
```

### 5.7 Workflow Testing

```typescript
it('should allow typical proyek workflow', async () => {
  const repository = new PrismaProyekRepository(prisma);
  const createUseCase = new CreateProyekUseCase(repository);
  const updateUseCase = new UpdateProyekUseCase(repository);

  // DRAFT
  const created = await createUseCase.execute({ status: 'DRAFT', ... });
  expect(created.proyek?.status).toBe('DRAFT');

  // DRAFT → BERJALAN
  const berjalan = await updateUseCase.execute(created.proyek!.id, {
    status: 'BERJALAN',
  });
  expect(berjalan.proyek?.status).toBe('BERJALAN');

  // BERJALAN → SELESAI
  const selesai = await updateUseCase.execute(created.proyek!.id, {
    status: 'SELESAI',
  });
  expect(selesai.proyek?.status).toBe('SELESAI');
});
```

---

## 6. Domain Test Reference

### 6.1 IKU Tests (✅ 18 tests)

**File**: `tests/api/iku.test.ts`


| Group  | Test Case                              | Priority |
| ------ | -------------------------------------- | -------- |
| CREATE | Create new IKU with valid data         | High     |
| CREATE | Duplicate code validation              | High     |
| CREATE | Invalid target validation (>100 or <0) | Medium   |
| READ   | List all IKU                           | High     |
| READ   | Filter by periode                      | High     |
| READ   | Empty list handling                    | Low      |
| GET    | Get by ID                              | High     |
| GET    | Non-existent IKU                       | High     |
| UPDATE | Update name/description                | Medium   |
| UPDATE | Update target                          | Medium   |
| UPDATE | Partial update                         | Medium   |
| DELETE | Soft delete                            | High     |
| DELETE | Cascade delete RK Ketua                | High     |


### 6.2 Tim Tests (✅ 20 tests)

**File**: `tests/api/tim.test.ts`


| Group   | Test Case                  | Priority |
| ------- | -------------------------- | -------- |
| CREATE  | Create new tim             | High     |
| CREATE  | Create without description | Medium   |
| CREATE  | Create inactive tim        | Medium   |
| READ    | List all for organization  | High     |
| READ    | Filter active only         | Medium   |
| GET     | Get by ID with anggota     | High     |
| GET     | Non-existent tim           | High     |
| UPDATE  | Name and description       | Medium   |
| UPDATE  | Activate/deactivate toggle | Medium   |
| DELETE  | Soft delete                | High     |
| ANGGOTA | Add regular member         | High     |
| ANGGOTA | Add ketua                  | High     |
| ANGGOTA | Prevent duplicate member   | High     |
| ANGGOTA | Remove member              | High     |


### 6.3 Proyek Tests (✅ 24 tests)

**File**: `tests/api/proyek.test.ts`


| Group    | Test Case                                               | Priority |
| -------- | ------------------------------------------------------- | -------- |
| CREATE   | New proyek                                              | High     |
| CREATE   | All status types (DRAFT, BERJALAN, SELESAI, DIBATALKAN) | Medium   |
| CREATE   | Invalid RK Ketua ID                                     | High     |
| CREATE   | End date before start date                              | Medium   |
| READ     | List by RK Ketua                                        | High     |
| READ     | Filter by PIC                                           | Medium   |
| READ     | Filter by status                                        | Medium   |
| GET      | Get by ID with relations                                | High     |
| GET      | Non-existent proyek                                     | High     |
| UPDATE   | Status DRAFT → BERJALAN                                 | High     |
| UPDATE   | Name and description                                    | Medium   |
| UPDATE   | Dates                                                   | Medium   |
| UPDATE   | Change PIC                                              | Medium   |
| DELETE   | Soft delete                                             | High     |
| DELETE   | Cascade delete RK Anggota                               | High     |
| WORKFLOW | DRAFT → BERJALAN → SELESAI                              | High     |
| WORKFLOW | Cancel proyek (DIBATALKAN)                              | Medium   |


### 6.4 Task Item Tests (✅ 22 tests)

**File**: `tests/api/task-item.test.ts`


| Group    | Test Case                                           | Priority |
| -------- | --------------------------------------------------- | -------- |
| CREATE   | New task                                            | High     |
| CREATE   | All status types (TODO, IN_PROGRESS, DONE, BLOCKED) | Medium   |
| CREATE   | Invalid IKI Anggota ID                              | High     |
| READ     | List by IKI Anggota                                 | High     |
| READ     | Filter by status                                    | Medium   |
| READ     | Empty list for non-existent parent                  | Low      |
| GET      | Get by ID                                           | High     |
| GET      | Non-existent task                                   | High     |
| UPDATE   | Status                                              | High     |
| UPDATE   | Name and description                                | Medium   |
| UPDATE   | Dates (dueDate)                                     | Medium   |
| UPDATE   | Non-existent task                                   | High     |
| DELETE   | Soft delete                                         | High     |
| DELETE   | Non-existent task                                   | High     |
| WORKFLOW | TODO → IN_PROGRESS → DONE                           | High     |
| WORKFLOW | Mark as BLOCKED                                     | Medium   |


### 6.5 RK Ketua Tests (⏳ 18 tests planned)

**File**: `tests/api/rk-ketua.test.ts`


| Group    | Test Case                           | Priority |
| -------- | ----------------------------------- | -------- |
| CREATE   | New RK Ketua with valid IKU and Tim | High     |
| CREATE   | Fail with invalid IKU ID            | High     |
| CREATE   | Fail with invalid Tim ID            | High     |
| CREATE   | Duplicate code validation           | Medium   |
| READ     | List all                            | High     |
| READ     | Filter by IKU                       | Medium   |
| READ     | Filter by Tim                       | Medium   |
| READ     | Filter by status                    | Medium   |
| GET      | By ID                               | High     |
| GET      | Non-existent                        | High     |
| UPDATE   | Name and description                | Medium   |
| UPDATE   | Status DRAFT → DIAJUKAN             | High     |
| UPDATE   | Status → DISETUJUI                  | Medium   |
| UPDATE   | Partial update                      | Low      |
| DELETE   | Soft delete                         | High     |
| DELETE   | Cascade delete Proyek               | High     |
| WORKFLOW | DRAFT → DIAJUKAN → DISETUJUI        | High     |
| WORKFLOW | DIAJUKAN → REVISI → DIAJUKAN        | Medium   |


### 6.6 RK Anggota Tests (⏳ 20 tests planned)

**File**: `tests/api/rk-anggota.test.ts`


| Group    | Test Case                                   | Priority |
| -------- | ------------------------------------------- | -------- |
| CREATE   | New with valid Proyek and Pegawai           | High     |
| CREATE   | Fail invalid Proyek ID                      | High     |
| CREATE   | Fail invalid Pegawai ID                     | High     |
| CREATE   | Duplicate code validation                   | Medium   |
| CREATE   | Auth: Ketua Tim can create for team members | High     |
| CREATE   | Auth: Anggota can create for self           | High     |
| CREATE   | Auth: Fail for other team's member          | High     |
| READ     | List all                                    | High     |
| READ     | Filter by Proyek                            | Medium   |
| READ     | Filter by Pegawai                           | Medium   |
| READ     | Filter by status                            | Medium   |
| GET      | By ID                                       | High     |
| GET      | Non-existent                                | High     |
| UPDATE   | Name/description                            | Medium   |
| UPDATE   | Status transitions                          | High     |
| UPDATE   | Authorization checks                        | High     |
| DELETE   | Soft delete                                 | High     |
| DELETE   | Cascade delete IKI Anggota                  | High     |
| DELETE   | Authorization checks                        | High     |
| WORKFLOW | Status transitions                          | Medium   |


### 6.7 IKI Anggota Tests (⏳ 18 tests planned)

**File**: `tests/api/iki-anggota.test.ts`


| Group      | Test Case                 | Priority |
| ---------- | ------------------------- | -------- |
| CREATE     | New with valid RK Anggota | High     |
| CREATE     | With bobot 0-100          | Medium   |
| CREATE     | Fail bobot > 100          | Medium   |
| CREATE     | Authorization checks      | High     |
| READ       | List all                  | High     |
| READ       | Filter by RK Anggota      | Medium   |
| READ       | Calculate total bobot     | Medium   |
| GET        | By ID                     | High     |
| GET        | Non-existent              | High     |
| UPDATE     | Name/description          | Medium   |
| UPDATE     | Bobot                     | Medium   |
| UPDATE     | Authorization checks      | High     |
| DELETE     | Soft delete               | High     |
| DELETE     | Cascade delete Task Items | High     |
| DELETE     | Authorization checks      | High     |
| VALIDATION | Total bobot ≤ 100%        | Medium   |
| VALIDATION | Bobot distribution        | Low      |
| AUTH       | Ketua vs Anggota access   | High     |


### 6.8 Pegawai Tests (⏳ 16 tests planned)

**File**: `tests/api/pegawai.test.ts`


| Group  | Test Case                | Priority |
| ------ | ------------------------ | -------- |
| CREATE | New with valid data      | High     |
| CREATE | All jenisJabatan types   | Medium   |
| CREATE | Duplicate NIP validation | High     |
| CREATE | Invalid email            | Medium   |
| READ   | List all                 | High     |
| READ   | Filter by organizationId | Medium   |
| READ   | Filter by unitKerjaId    | Medium   |
| READ   | Filter by status         | Medium   |
| GET    | By ID                    | High     |
| GET    | Non-existent             | High     |
| UPDATE | Profile info             | Medium   |
| UPDATE | Status changes           | Medium   |
| UPDATE | Unit kerja transfer      | Medium   |
| DELETE | Soft delete              | High     |
| DELETE | Cascade effects          | High     |
| AUTH   | Admin only access        | High     |


---

## 7. Authorization Testing

### 7.1 Strategy

Authorization testing memerlukan setup multi-user dengan different roles:

```typescript
let ppkUser: any;       // PPK role — full access
let ketuaTim: any;      // Ketua Tim — manage team data
let anggotaTim: any;    // Anggota — own data only
let otherPegawai: any;  // Non-member — no access

beforeAll(async () => {
  await cleanupTestData(prisma);

  // Create users with different roles
  ppkUser = await createTestUser(prisma, { email: 'ppk@test.com' });
  const ketuaUser = await createTestUser(prisma, { email: 'ketua@test.com' });
  const anggotaUser = await createTestUser(prisma, { email: 'anggota@test.com' });

  const org = await createTestOrganization(prisma);

  // Assign roles
  await prisma.organizationMember.create({
    data: { userId: ppkUser.id, organizationId: org.id, role: 'PPK', isActive: true },
  });
  await prisma.organizationMember.create({
    data: { userId: ketuaUser.id, organizationId: org.id, role: 'PEGAWAI', isActive: true },
  });

  // Create pegawai
  ketuaTim = await createTestPegawai(prisma, ketuaUser.id, org.id, { nip: '...' });
  anggotaTim = await createTestPegawai(prisma, anggotaUser.id, org.id, { nip: '...' });

  // Create tim with ketua and anggota
  const tim = await createTestTim(prisma, org.id);
  await prisma.anggotaTim.create({ data: { timId: tim.id, pegawaiId: ketuaTim.id, isKetua: true } });
  await prisma.anggotaTim.create({ data: { timId: tim.id, pegawaiId: anggotaTim.id, isKetua: false } });
});
```

### 7.2 Authorization Test Cases

**File**: `tests/api/authorization.test.ts` (⏳ 25 tests planned)


| Resource    | Test                            | Expected          |
| ----------- | ------------------------------- | ----------------- |
| IKU         | PPK can create                  | ✅ Success         |
| IKU         | Non-PPK cannot create           | ❌ Forbidden       |
| IKU         | Non-PPK cannot update           | ❌ Forbidden       |
| IKU         | Non-PPK cannot delete           | ❌ Forbidden       |
| RK Ketua    | Ketua Tim can CRUD              | ✅ Success         |
| RK Ketua    | Anggota can READ only           | ✅ Read, ❌ Write   |
| RK Ketua    | Non-member cannot access        | ❌ Forbidden       |
| RK Anggota  | Ketua can manage all members    | ✅ Success         |
| RK Anggota  | Anggota can manage own only     | ✅ Own, ❌ Others   |
| RK Anggota  | Cannot access other team's data | ❌ Forbidden       |
| IKI Anggota | Ketua can manage all            | ✅ Success         |
| IKI Anggota | Anggota can manage own          | ✅ Own, ❌ Others   |
| Task Item   | Ketua can manage all team tasks | ✅ Success         |
| Task Item   | Anggota can manage own tasks    | ✅ Own, ❌ Others   |
| Task Item   | Cannot view other team's tasks  | ❌ Forbidden       |
| Pegawai     | Admin (PPK/ADMIN_HR) only       | ✅ Admin, ❌ Others |
| Session     | Valid session required          | ✅/❌               |
| Hierarchy   | Check parent resource ownership | ✅/❌               |


### 7.3 Testing Authorization Policies

Test policy functions in `src/application/policies/` directly:

```typescript
import { evaluateRKAnggotaAccessPolicy } from '@/application/policies/access-rk-anggota-policy';
import { isKetuaTim } from '@/application/policies/team-membership';

it('ketua should access all team RK Anggota', async () => {
  const result = await evaluateRKAnggotaAccessPolicy(prisma, ketuaTim.id, rkAnggotaId);
  expect(result.allowed).toBe(true);
  expect(result.context?.isKetua).toBe(true);
});

it('anggota should only access own RK Anggota', async () => {
  const ownResult = await evaluateRKAnggotaAccessPolicy(prisma, anggotaTim.id, ownRkAnggotaId);
  expect(ownResult.allowed).toBe(true);
  expect(ownResult.context?.isOwner).toBe(true);

  const otherResult = await evaluateRKAnggotaAccessPolicy(prisma, anggotaTim.id, otherRkAnggotaId);
  expect(otherResult.allowed).toBe(false);
});

it('ketua helper should require active chair membership', async () => {
  await expect(isKetuaTim(prisma, ketuaTim.id, tim.id)).resolves.toBe(true);
});
```

---

## 8. Integration Testing

### 8.1 Full Hierarchy Creation & Deletion

```typescript
describe('Full Hierarchy Workflow', () => {
  it('should create complete hierarchy from IKU to TaskItem', async () => {
    // 1. Create IKU
    // 2. Create RK Ketua linked to IKU
    // 3. Create Proyek linked to RK Ketua
    // 4. Create RK Anggota linked to Proyek
    // 5. Create IKI Anggota linked to RK Anggota
    // 6. Create TaskItem linked to IKI Anggota
    // 7. Verify all relationships
  });

  it('should cascade delete entire hierarchy from IKU', async () => {
    // Delete IKU → verify all children (RKKetua → Proyek → ... → TaskItem) are soft deleted
  });
});
```

### 8.2 Multi-Team Scenario

```typescript
it('should handle pegawai in multiple teams', async () => {
  // Pegawai A is ketua in Tim 1 and anggota in Tim 2
  // Verify correct access levels in each team's data
});
```

### 8.3 Status Workflow End-to-End

```typescript
it('should complete full status lifecycle', async () => {
  // RK Ketua: DRAFT → DIAJUKAN → DISETUJUI → FINAL
  // With related Proyek: DRAFT → BERJALAN → SELESAI
  // With Tasks: TODO → IN_PROGRESS → DONE
});
```

---

## 9. Running Tests

### Basic Commands

```bash
# Semua test
pnpm test

# Watch mode (auto-rerun saat file berubah)
pnpm test -- --watch

# Browser UI (interactive)
pnpm run test:ui

# Dengan coverage report
pnpm test -- --coverage

# Verbose output
pnpm test -- --reporter=verbose
```

### Run Specific Tests

```bash
# Satu file
pnpm test tests/api/tim.test.ts

# Multiple files
pnpm test tests/api/tim.test.ts tests/api/proyek.test.ts

# By name pattern (semua test yang mengandung "should create")
pnpm test -- -t "should create"

# By describe block
pnpm test -- -t "CREATE - Proyek"
```

### Focused Testing

```typescript
// Jalankan HANYA test ini (skip semua lainnya)
it.only('should create a new proyek', async () => { ... });

// Skip test ini
it.skip('broken test', async () => { ... });

// Skip seluruh describe block
describe.skip('Pending tests', () => { ... });
```

### Parallel vs Sequential

```bash
# Parallel (default — lebih cepat)
pnpm test

# Sequential (jika ada race conditions)
pnpm test -- --sequence

# Dengan thread limit
pnpm test -- --pool=threads --poolOptions.threads.maxThreads=2
```

### Coverage Report

```bash
# Generate coverage
pnpm test -- --coverage

# Lihat di browser
open coverage/index.html

# Hanya untuk file tertentu
pnpm test -- --coverage tests/api/tim.test.ts
```

---

## 10. Debugging

### Verbose Logging

```bash
# Vitest verbose reporter
pnpm test -- --reporter=verbose

# Prisma query logging (tambah di test file)
const prisma = new PrismaClient({
  log: ['query', 'error', 'warn'],
});
```

### Focus Single Test

```typescript
// Gunakan .only untuk isolasi
it.only('the failing test', async () => {
  // Tambah logging
  const result = await useCase.execute({ ... });
  console.log('Result:', JSON.stringify(result, null, 2));
  expect(result.success).toBe(true);
});
```

### Inspect Test Data

```typescript
// Tambah di test untuk debug
beforeAll(async () => {
  testData = await createTestHierarchy(prisma);
  console.log('Test Data IDs:', {
    userId: testData.user.id,
    orgId: testData.org.id,
    pegawaiId: testData.pegawai.id,
    timId: testData.tim.id,
  });
});
```

### Database State Inspection

```bash
# Buka Prisma Studio untuk test database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/kinara_test" pnpm exec prisma studio
```

### Common Debug Patterns

```typescript
// Check jika data sudah ada sebelum test
it('debug: check existing data', async () => {
  const count = await prisma.proyek.count({ where: { deletedAt: null } });
  console.log('Active proyek count:', count);

  const all = await prisma.proyek.findMany({ where: { deletedAt: null } });
  console.log('All proyek:', all.map(p => ({ id: p.id, code: p.code })));
});
```

---

## 11. CI/CD Integration

### GitHub Actions Example

```yaml
# .github/workflows/test.yml
name: Tests

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: kinara_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: 10

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm

      - run: pnpm install --frozen-lockfile

      - name: Generate Prisma Client
        run: pnpm exec prisma generate

      - name: Run Migrations
        run: pnpm exec prisma migrate deploy
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/kinara_test

      - name: Run Tests
        run: pnpm test -- --coverage
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/kinara_test
          NEXTAUTH_SECRET: ci-test-secret-key-minimum-32-chars
          NEXTAUTH_URL: http://localhost:3000
          NODE_ENV: test

      - name: Upload Coverage
        uses: actions/upload-artifact@v4
        with:
          name: coverage-report
          path: coverage/
```

### Pre-commit Hook

```bash
# package.json — tambahkan di scripts
{
  "scripts": {
    "precommit": "pnpm run type-check && pnpm test"
  }
}
```

---

## 12. Troubleshooting

### "Cannot connect to database"

```bash
# 1. Pastikan PostgreSQL berjalan
pg_isready -h localhost -p 5432

# 2. Buat test database jika belum ada
createdb kinara_test

# 3. Jalankan migration
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/kinara_test" pnpm exec prisma migrate deploy

# 4. Generate Prisma client
pnpm exec prisma generate
```

### "Unique constraint violated"

Test data belum di-cleanup. Pastikan:

```typescript
beforeAll(async () => {
  await cleanupTestData(prisma);   // <-- HARUS ada sebelum setup
  testData = await createTestHierarchy(prisma);
});

afterAll(async () => {
  await cleanupTestData(prisma);   // <-- HARUS ada setelah semua test
  await prisma.$disconnect();
});
```

### "Module not found: @/core/..."

Path alias tidak ter-resolve. Pastikan `vitest.config.ts` memiliki:

```typescript
resolve: {
  alias: {
    '@': path.resolve(__dirname, './src'),
  },
},
```

### Tests Saling Interfere

- Jangan share state antar test via variable global
- Gunakan `cleanupTestData` di `beforeAll` DAN `afterAll`
- Buat data fresh untuk setiap UPDATE/DELETE test
- Jangan rely pada urutan eksekusi test

### Tests Lambat

```bash
# 1. Gunakan local PostgreSQL (bukan Docker)
# 2. Enable parallel execution
pnpm test -- --pool=threads

# 3. Reduce setup overhead — buat hierarchy sekali per file, bukan per test
# 4. Gunakan SSD untuk database storage
```

### Prisma Client Not Generated

```bash
# Error: @prisma/client did not initialize
pnpm exec prisma generate
```

### "Cannot find module 'vitest-mock-extended'"

```bash
pnpm add -D vitest-mock-extended
```

---

## 13. Coverage Status

### Current Status (filesystem — diperbarui 2026-07)

Tabel di bawah mencerminkan file yang **benar-benar ada** di `tests/`. Klaim lama
(`iku.test.ts`, `task-item.test.ts` 100%) dihapus karena file tersebut tidak ada.

| Area | Lokasi aktual | Catatan |
|------|---------------|---------|
| API Tim / Proyek / Laporan / IKU cascade | `tests/api/` | Ada; bukan suite CRUD IKU penuh |
| Policy authz | `tests/unit/application/policies/` | role, rk-anggota, aktivitas, proyek, kegiatan, team-membership |
| Use case Result / penugasan / siklus | `tests/unit/` | Kuat di penugasan-target & siklus |
| Integration | `tests/integration/` | CRUD, KIPAPP, unification-contract, penugasan HTTP |
| Coverage tool | `npm run test:coverage` | Memakai `@vitest/coverage-v8` |

Gate integrasi Menara dijalankan terpisah tanpa menurunkan threshold global:

```bash
pnpm run test:coverage:menara
```

Gate ini mengukur kontrak client, orkestrasi sinkronisasi, feature flag, dan validasi
input Menara dengan threshold minimal 80% untuk lines, functions, branches, dan statements.

> Baseline repo-wide per 2026-07-20 masih belum lolos `pnpm run test:coverage`:
> lines 52,48%, functions 67,88%, branches 61,22%, statements 52,48%.
> Threshold global 80% tetap dipertahankan; gate Menara bukan pengganti pekerjaan
> menaikkan coverage modul legacy.

Critical browser flow pegawai Menara memakai Chromium dan akun seed lokal:

```bash
pnpm exec playwright install chromium
pnpm run db:seed
pnpm run test:e2e:menara
```

API pegawai dan sinkronisasi diintersep secara deterministik; login tetap memakai
Auth.js nyata. Kredensial dapat dioverride melalui `E2E_ADMIN_EMAIL`,
`E2E_ADMIN_PASSWORD`, `E2E_PEGAWAI_EMAIL`, dan `E2E_PEGAWAI_PASSWORD`.

### Priority tes berikutnya

1. Policy unit tersisa (`access-siklus`, `access-laporan-bulanan`, `unit-scope`)
2. API authz matrix untuk mutate Aktivitas / Proyek
3. Tutup gap CI: type-check harus hijau penuh di branch utama

### Targets

| Milestone | Fokus |
|-----------|--------|
| Sekarang | Policy kritis + CI hijau |
| Berikutnya | Authz HTTP + soft-delete regression |
| Nanti | Coverage numerik 80%+ domain inti |

---

## 14. Checklist & Best Practices

### Before Writing Tests

- Baca use case source code untuk memahami business logic
- Identifikasi semua input validations
- Identifikasi parent dependencies (apa yang harus ada dulu)
- List semua status transitions jika ada
- Identifikasi cascade delete effects

### Test File Checklist

- `beforeAll`: `cleanupTestData` → `createTestHierarchy` → domain-specific setup
- `afterAll`: `cleanupTestData` → `prisma.$disconnect()`
- Describe blocks: CREATE, READ-List, READ-Get, UPDATE, DELETE, WORKFLOW
- Test names follow convention: `should <action> <expected outcome>`
- Success AND error cases tested
- Authorization tested (jika applicable)
- Cascade delete tested (jika ada children)
- Status workflow tested (jika ada enum status)

### Before Committing

- `pnpm test` passes semua
- `pnpm run type-check` passes
- Tidak ada `console.log` tersisa di test (kecuali di setup.ts)
- Tidak ada `.only` atau `.skip` tersisa
- Tidak ada hardcoded UUIDs
- Assertions menggunakan descriptive matchers
- Test data di-cleanup properly

### DO

- ✅ Clean up test data di `beforeAll` dan `afterAll`
- ✅ Gunakan factory functions dari `test-helpers.ts`
- ✅ Test success AND error cases
- ✅ Test authorization per role
- ✅ Buat fresh data untuk setiap destructive test (update/delete)
- ✅ Gunakan descriptive test names
- ✅ Run tests sebelum commit
- ✅ Verify soft delete behavior (check `deletedAt`)

### DON'T

- ❌ Share mutable state antar test
- ❌ Hardcode IDs atau timestamps
- ❌ Gunakan production database untuk testing
- ❌ Tinggalkan `console.log` di test code
- ❌ Skip error case testing
- ❌ Bergantung pada urutan eksekusi test
- ❌ Buat PrismaClient baru di setiap test (satu per file cukup)
- ❌ Lupa `await` pada async operations

---

## Bagian 3 — Uji manual: hapus anggota dari tim

### Tujuan pengujian

Memastikan aksi remove anggota tim bekerja end-to-end:

- tombol remove aktif setelah konfirmasi
- request API `DELETE` sukses
- dialog tertutup otomatis
- list anggota ter-refresh
- data menggunakan soft delete (`deleted_at` terisi, record tidak hilang permanen)

### A. Uji via browser (utama)

1. Login di `http://localhost:3000/login` menggunakan:
  - `admin@kinara.dev` / `admin`
2. Buka halaman `http://localhost:3000/tim`.
3. Buka DevTools (`Console` dan `Network`).
4. Pilih tim, buka kelola anggota, lalu klik tombol remove (`❌`) pada salah satu anggota.
5. Centang checkbox konfirmasi, lalu klik **Keluarkan dari Tim**.

Kriteria lulus:

1. Dialog konfirmasi muncul.
2. Tombol submit aktif setelah checkbox dicentang.
3. Request `DELETE /api/v1/tim/{TIM_ID}/anggota/{ANGGOTA_ID}` sukses.
4. Dialog tertutup dan daftar anggota otomatis diperbarui.

### B. Uji via API (opsional)

```bash
# 1) Login dan simpan cookie
curl -X POST http://localhost:3000/api/auth/signin/credentials \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@kinara.dev","password":"admin123"}' \
  -c cookies.txt

# 2) Ambil daftar tim
curl -X GET http://localhost:3000/api/v1/tim -b cookies.txt

# 3) Ambil anggota tim
curl -X GET http://localhost:3000/api/v1/tim/{TIM_ID}/anggota -b cookies.txt

# 4) Hapus anggota (soft delete)
curl -X DELETE http://localhost:3000/api/v1/tim/{TIM_ID}/anggota/{ANGGOTA_ID} \
  -b cookies.txt \
  -H "Content-Type: application/json"
```

Expected response:

```json
{
  "success": true,
  "data": null
}
```

### C. Verifikasi database (opsional)

```bash
pnpm run db:studio
```

```sql
-- Anggota yang sudah di-soft delete
SELECT id, tim_id, pegawai_id, is_ketua, deleted_at
FROM anggota_tim
WHERE deleted_at IS NOT NULL;

-- Anggota aktif di tim tertentu
SELECT id, tim_id, pegawai_id, is_ketua
FROM anggota_tim
WHERE tim_id = 'YOUR_TIM_ID' AND deleted_at IS NULL;
```

## Troubleshooting fitur remove member


| Gejala                        | Kemungkinan penyebab                 | Tindakan                                                  |
| ----------------------------- | ------------------------------------ | --------------------------------------------------------- |
| Tombol remove tidak aktif     | Checkbox konfirmasi belum dicentang  | Centang "Saya memahami konsekuensi..."                    |
| Error "Anggota tim not found" | ID salah atau anggota sudah terhapus | Refresh halaman dan cek data aktif (`deleted_at IS NULL`) |
| Dialog tidak menutup          | Error API terjadi                    | Cek `Console` dan `Network` untuk detail error            |
| List anggota tidak update     | Re-fetch belum terpanggil            | Tutup-buka dialog kelola anggota atau refresh halaman     |


### Jika masih gagal

1. Kumpulkan error dari `Console` browser.
2. Simpan response error dari `Network` tab.
3. Verifikasi konsistensi data di database.
4. Jika perlu, reset data lokal dengan `pnpm run db:push` lalu `pnpm run db:seed`.

---

## Cron Penugasan Periodik

Endpoint cron memerlukan header `x-cron-secret` yang cocok dengan env `CRON_SECRET`.
Semua cron bersifat idempoten — aman dijalankan berulang kali.

```bash
# Set variabel bantu
CRON_SECRET="your-cron-secret"
BASE="http://localhost:3000/api/v1/cron/penugasan"

# 1. Buka siklus baru (Minggu pagi untuk MINGGUAN, tanggal 1 untuk BULANAN)
curl -X POST "$BASE/open-cycles?jenis=MINGGUAN" \
  -H "x-cron-secret: $CRON_SECRET"

curl -X POST "$BASE/open-cycles?jenis=BULANAN" \
  -H "x-cron-secret: $CRON_SECRET"

# 2. Rilis siklus yang jadwal rilisnya sudah tiba
#    (jalankan setiap jam atau beberapa kali sehari)
curl -X POST "$BASE/release-scheduled" \
  -H "x-cron-secret: $CRON_SECRET"

# 3. Tutup siklus yang endDate-nya sudah lewat + carry-over tugas belum selesai
#    (jalankan Minggu malam untuk MINGGUAN, atau tanggal 1 tiap bulan untuk BULANAN)
curl -X POST "$BASE/close-cycles?jenis=MINGGUAN" \
  -H "x-cron-secret: $CRON_SECRET"

curl -X POST "$BASE/close-cycles?jenis=BULANAN" \
  -H "x-cron-secret: $CRON_SECRET"
```

### Uji manual jadwal rilis

```bash
# 1. Login sebagai ketua (dapatkan cookies)
curl -X POST http://localhost:3000/api/auth/callback/credentials \
  -H "Content-Type: application/json" \
  -d '{"email":"ketua1@kinara.dev","password":"ketua1"}' \
  -c cookies.txt

# 2. Jadwalkan rilis siklus pada waktu lampau (untuk tes cron)
curl -X POST "http://localhost:3000/api/v1/siklus-penugasan/{SIKLUS_ID}/schedule-release" \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"scheduledReleaseAt":"2026-06-01T00:00:00Z"}'

# 3. Panggil cron release-scheduled — siklus harus berubah ke DIRILIS
curl -X POST "$BASE/release-scheduled" \
  -H "x-cron-secret: $CRON_SECRET"
```

### Konvensi minggu

Siklus MINGGUAN menggunakan **Minggu–Sabtu** (bukan ISO Senin–Minggu).
`getWeekBounds(date)` di `src/shared/utils/siklus-dates.ts` mengembalikan
`{ start: Date (Minggu), end: Date (Sabtu) }`.

`getWeekBoundsForNthWeek(year, month, n)` mengembalikan batas minggu ke-n
(1-based) dalam bulan tersebut, berguna untuk UI "pilih siklus minggu ke-N".

---

## Bagian N — Fitur: Laporan Bulanan

Domain `laporan-bulanan` menyediakan snapshot kinerja bulanan per Tim atau Pegawai.

### Cara generate laporan (manual via UI)

1. Login ke aplikasi (`http://localhost:3000`).
2. Buka menu **Laporan Bulanan** di sidebar (bagian Monitoring).
3. Klik **Generate Laporan** → pilih scope (Tim/Pegawai), tim/pegawai target, tahun, dan bulan.
4. Klik **Generate** — jika laporan sudah ada untuk periode yang sama, snapshot diperbarui (idempotent).
5. Klik **Detail** → lihat ringkasan, breakdown IKU, dan daftar aktivitas.
6. Klik **Cetak** → browser print dialog tampil (CSS @media print aktif).

### Cara generate laporan (manual via API)

```bash
# Login dulu
curl -X POST "http://localhost:3000/api/auth/callback/credentials" \
  -c cookies.txt -b cookies.txt \
  -d "email=ketua@kinara.dev&password=Ketua123!&csrfToken=..."

# Generate laporan TIM
curl -X POST "http://localhost:3000/api/v1/laporan-bulanan" \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"scope":"TIM","timId":"<TIM_ID>","tahun":2026,"bulan":6}'

# Generate laporan PEGAWAI
curl -X POST "http://localhost:3000/api/v1/laporan-bulanan" \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"scope":"PEGAWAI","pegawaiId":"<PEGAWAI_ID>","tahun":2026,"bulan":6}'

# List laporan
curl "http://localhost:3000/api/v1/laporan-bulanan?tahun=2026" -b cookies.txt

# Detail laporan
curl "http://localhost:3000/api/v1/laporan-bulanan/<LAPORAN_ID>" -b cookies.txt

# Hapus laporan (soft delete)
curl -X DELETE "http://localhost:3000/api/v1/laporan-bulanan/<LAPORAN_ID>" -b cookies.txt
```

### Auto-generate saat siklus BULANAN ditutup

Saat siklus penugasan BULANAN ditutup (manual atau cron), laporan TIM + laporan per anggota
otomatis di-generate (best-effort — kegagalan laporan tidak membatalkan penutupan siklus).

```bash
# Tutup siklus BULANAN (laporan otomatis dibuat)
curl -X POST "http://localhost:3000/api/v1/siklus-penugasan/<SIKLUS_ID>/close" \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"catatanPenutupan":"Tutup manual"}'
```

### Uji manual (end-to-end)

1. Seed data: `npm run db:seed`
2. Jalankan: `npm run dev`
3. Login sebagai ketua (`ketua@kinara.dev` / `Ketua123!`)
4. Buat siklus BULANAN dan isi beberapa aktivitas
5. Tutup siklus → laporan muncul otomatis di `/laporan-bulanan`
6. Generate laporan manual dari UI → verifikasi angka cocok dengan dashboard
7. Buka detail laporan → Cetak → cek print preview

### Menjalankan test laporan bulanan

```bash
# Memerlukan database PostgreSQL aktif
npm test -- tests/api/laporan-bulanan.test.ts
```

### Migrasi database

Jalankan setelah clone atau pertama kali setup:

```bash
npm run db:generate   # Regenerate Prisma client setelah schema berubah
npm run db:migrate    # Terapkan migrasi termasuk laporan_bulanan
```

Jika `db:migrate` tidak bisa dijalankan interaktif, gunakan:

```bash
npx prisma migrate dev --name add_laporan_bulanan --create-only
# kemudian edit migrasi jika perlu, lalu:
npx prisma migrate deploy
```
