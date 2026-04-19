# Architecture Incremental V2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menerapkan evolusi arsitektur Incremental V2 secara bertahap tanpa big-bang refactor, dimulai dari fondasi error/policy/composition root, pilot di domain `iku` dan `tim`, lalu roll-out ke domain lain.

**Architecture:** Pendekatan tetap mempertahankan struktur berjalan (`core`, `infrastructure`, `app`, `shared`) sambil memperkenalkan boundary baru (`application`, `interface-adapters`, `shared-kernel`) secara inkremental. Route handler dijadikan adapter tipis, dependency wiring dipusatkan, authorization dipindah ke policy layer, dan error domain/aplikasi dipetakan konsisten ke HTTP.

**Tech Stack:** Next.js 15 App Router, TypeScript strict, Prisma, NextAuth, Zod, Vitest.

---

## 1) Scope dan Output yang Diharapkan

### In Scope

- Standardisasi alur request di route handler: validate -> resolve use case -> execute -> map response/error.
- Implementasi composition root untuk domain pilot (`iku`, `tim`).
- Introduce typed error + HTTP error mapper.
- Pindah authorization logic dari `src/shared/utils/check-authorization.ts` ke `application/policies`.
- Penataan `shared` ke arah shared-kernel minimal.
- Penambahan tes untuk mapper/policy/composition root dan regression test endpoint pilot.

### Out of Scope (fase ini)

- Migrasi total seluruh domain ke `src/domain` + `src/application`.
- Penggantian total seluruh kontrak use case dari `{ success, data, error }` ke satu model baru untuk semua modul sekaligus.
- Perubahan database schema.

### Definition of Done Fase Implementasi

- Route handler domain pilot tidak lagi `new Prisma*Repository()` langsung.
- Error response 4xx/5xx konsisten via mapper.
- Authorization RK/Task tidak memakai helper traversal di `shared/utils`.
- Test existing tetap pass, plus test baru untuk layer tambahan pass.
- Dokumentasi `docs/ARCHITECTURE.md` dan `GUIDE.md` sinkron dengan implementasi.

---

## 2) Baseline File Map (Current -> Target)

### Existing Files (akan dimodifikasi)

- `src/app/api/v1/iku/route.ts`
- `src/app/api/v1/iku/[id]/route.ts`
- `src/app/api/v1/tim/route.ts`
- `src/app/api/v1/tim/[id]/route.ts`
- `src/app/api/v1/rk-anggota/[id]/route.ts`
- `src/app/api/v1/task-item/[id]/route.ts`
- `src/shared/utils/check-authorization.ts`
- `docs/ARCHITECTURE.md`
- `GUIDE.md`

### New Files (akan dibuat)

- `src/application/errors/AppError.ts`
- `src/application/errors/ValidationError.ts`
- `src/application/errors/AuthorizationError.ts`
- `src/application/errors/NotFoundError.ts`
- `src/application/errors/ConflictError.ts`
- `src/interface-adapters/http/map-error-to-http.ts`
- `src/interface-adapters/http/api-response.ts`
- `src/interface-adapters/http/with-error-mapping.ts`
- `src/application/composition/iku.ts`
- `src/application/composition/tim.ts`
- `src/application/policies/access-rk-anggota-policy.ts`
- `src/application/policies/access-task-item-policy.ts`
- `src/shared-kernel/result.ts`
- `tests/unit/interface-adapters/http/map-error-to-http.test.ts`
- `tests/unit/application/policies/access-rk-anggota-policy.test.ts`
- `tests/unit/application/policies/access-task-item-policy.test.ts`
- `tests/integration/api/iku-route-architecture.test.ts`
- `tests/integration/api/tim-route-architecture.test.ts`

> Catatan: Bila naming folder test di repo berbeda (mis. semua di `tests/api`), sesuaikan lokasi test tetapi tetap pertahankan cakupan test plan ini.

---

## 3) Strategi Delivery dan Branching

- Branch rekomendasi: `chore/architecture-v2-incremental`.
- Delivery dibagi 7 task besar, masing-masing bisa di-PR terpisah.
- Setiap task harus menghasilkan kondisi deployable dan backward-compatible.
- Gunakan feature flag ringan bila ada perubahan behavior berisiko.

---

## 4) Task-by-Task Implementation Plan

### Task 1: Fondasi Error Taxonomy + HTTP Mapper

**Objective:** Menyiapkan fondasi error terstruktur dan mapper HTTP agar route handler tidak melakukan mapping error manual.

**Files:**

- Create: `src/application/errors/AppError.ts`
- Create: `src/application/errors/ValidationError.ts`
- Create: `src/application/errors/AuthorizationError.ts`
- Create: `src/application/errors/NotFoundError.ts`
- Create: `src/application/errors/ConflictError.ts`
- Create: `src/interface-adapters/http/map-error-to-http.ts`
- Create: `src/interface-adapters/http/api-response.ts`
- Create: `src/interface-adapters/http/with-error-mapping.ts`
- Test: `tests/unit/interface-adapters/http/map-error-to-http.test.ts`
- **Step 1: Tulis failing test untuk mapping typed error ke HTTP status**
  - Kasus minimal:
    - `ValidationError` -> 400
    - `AuthorizationError` -> 403
    - `NotFoundError` -> 404
    - `ConflictError` -> 409
    - unknown error -> 500
- **Step 2: Jalankan test untuk memastikan fail**
  - Run: `npm test -- tests/unit/interface-adapters/http/map-error-to-http.test.ts`
  - Expected: FAIL karena file mapper belum ada.
- **Step 3: Implement kelas error dan mapper**
  - `AppError` memiliki properti: `code`, `message`, `details?`.
  - Error turunan mengisi `code` default yang stabil.
  - Mapper menghasilkan shape response konsisten:
    - `{ error: string, code: string, details?: unknown }`
- **Step 4: Tambahkan helper response sukses**
  - `ok(data, meta?)`, `created(data)`, `noContent()`.
  - Hindari duplikasi `NextResponse.json(...)` raw di route pilot.
- **Step 5: Jalankan test + type check**
  - Run: `npm test -- tests/unit/interface-adapters/http/map-error-to-http.test.ts`
  - Run: `npm run type-check`
  - Expected: PASS.
- **Step 6: Commit**
  - `git add src/application/errors src/interface-adapters/http tests/unit/interface-adapters/http`
  - `git commit -m "chore(architecture): add typed application errors and http error mapper"`

---

### Task 2: Composition Root Domain Pilot (`iku`, `tim`)

**Objective:** Memusatkan wiring dependency route -> repository -> use case.

**Files:**

- Create: `src/application/composition/iku.ts`
- Create: `src/application/composition/tim.ts`
- Modify: `src/app/api/v1/iku/route.ts`
- Modify: `src/app/api/v1/iku/[id]/route.ts`
- Modify: `src/app/api/v1/tim/route.ts`
- Modify: `src/app/api/v1/tim/[id]/route.ts`
- **Step 1: Tulis failing test snapshot behavior endpoint pilot**
  - Tambah test integrasi tipis untuk memastikan respons sukses/error tidak berubah signifikan dari sisi kontrak API.
  - File: `tests/integration/api/iku-route-architecture.test.ts` dan `tests/integration/api/tim-route-architecture.test.ts`.
- **Step 2: Jalankan test baru, verifikasi fail**
  - Run: `npm test -- tests/integration/api/iku-route-architecture.test.ts tests/integration/api/tim-route-architecture.test.ts`
  - Expected: FAIL sebelum implementasi.
- **Step 3: Implement composition root**
  - `iku.ts` expose resolver:
    - `resolveCreateIKUUseCase()`
    - `resolveListIKUUseCase()`
    - `resolveGetIKUUseCase()`
    - `resolveUpdateIKUUseCase()`
    - `resolveDeleteIKUUseCase()`
  - `tim.ts` expose resolver use case domain tim.
  - Semua resolver instantiate repository dari `prisma` singleton di satu tempat.
- **Step 4: Refactor route `iku` dan `tim`**
  - Hilangkan `new Prisma*Repository` dan `new *UseCase` langsung dari route.
  - Route hanya:
    - auth check
    - validation
    - resolve use case
    - execute
    - format response
- **Step 5: Jalankan test integrasi + test existing**
  - Run: `npm test -- tests/integration/api/iku-route-architecture.test.ts tests/integration/api/tim-route-architecture.test.ts`
  - Run: `npm test -- tests/api/tim.test.ts tests/api/task-item.test.ts tests/api/proyek.test.ts`
  - Expected: PASS.
- **Step 6: Commit**
  - `git add src/application/composition src/app/api/v1/iku src/app/api/v1/tim tests/integration/api`
  - `git commit -m "refactor(api): use composition root for iku and tim routes"`

---

### Task 3: Adapter Tipis + Error Mapping Wrapper

**Objective:** Menormalkan pola route handler dan centralize try/catch behavior.

**Files:**

- Modify: `src/interface-adapters/http/with-error-mapping.ts`
- Modify: `src/app/api/v1/iku/route.ts`
- Modify: `src/app/api/v1/iku/[id]/route.ts`
- Modify: `src/app/api/v1/tim/route.ts`
- Modify: `src/app/api/v1/tim/[id]/route.ts`
- Test: `tests/integration/api/iku-route-architecture.test.ts`
- Test: `tests/integration/api/tim-route-architecture.test.ts`
- **Step 1: Buat wrapper `withErrorMapping(handler)`**
  - Wrapper menerima async handler dan mengembalikan response dengan mapper untuk error typed/unknown.
- **Step 2: Terapkan wrapper di route pilot**
  - Replace blok `try/catch` berulang.
  - Tetap pertahankan semantics status code saat ini (401/403/400/404/500).
- **Step 3: Pastikan format payload error konsisten**
  - Kontrak minimal: `error`, `code`, opsional `details`.
  - Untuk backward compatibility fase ini, `error` string harus tetap kompatibel dengan UI existing.
- **Step 4: Jalankan verifikasi**
  - Run: `npm run type-check`
  - Run: `npm test -- tests/integration/api/iku-route-architecture.test.ts tests/integration/api/tim-route-architecture.test.ts`
  - Expected: PASS.
- **Step 5: Commit**
  - `git add src/interface-adapters/http src/app/api/v1/iku src/app/api/v1/tim tests/integration/api`
  - `git commit -m "refactor(api): introduce thin handler wrapper with centralized error mapping"`

---

### Task 4: Migrasi Authorization ke Application Policies (RK Anggota + Task Item)

**Objective:** Memindahkan traversal authorization dari `shared/utils` ke policy layer.

**Files:**

- Create: `src/application/policies/access-rk-anggota-policy.ts`
- Create: `src/application/policies/access-task-item-policy.ts`
- Modify: `src/app/api/v1/rk-anggota/[id]/route.ts`
- Modify: `src/app/api/v1/task-item/[id]/route.ts`
- Modify: `src/shared/utils/check-authorization.ts` (deprecation note / export compatibility sementara)
- Test: `tests/unit/application/policies/access-rk-anggota-policy.test.ts`
- Test: `tests/unit/application/policies/access-task-item-policy.test.ts`
- **Step 1: Tulis failing tests untuk policy**
  - Skenario wajib:
    - owner bisa akses
    - ketua tim bisa akses
    - selain owner/ketua ditolak
    - resource tidak ada -> not found/deny sesuai keputusan kontrak.
- **Step 2: Jalankan test policy, verifikasi fail**
  - Run: `npm test -- tests/unit/application/policies/access-rk-anggota-policy.test.ts tests/unit/application/policies/access-task-item-policy.test.ts`
  - Expected: FAIL.
- **Step 3: Implement policy service**
  - Return typed decision object:
    - `{ allowed: boolean, reason?: string, context?: { isOwner: boolean; isKetua: boolean } }`
  - Hindari import dari layer `shared/utils`.
- **Step 4: Refactor routes RK/Task untuk pakai policy**
  - Route hanya panggil policy.
  - Jika ditolak, throw/return `AuthorizationError`.
- **Step 5: Pasang deprecation sementara**
  - `check-authorization.ts` tetap ada sementara untuk endpoint lain, beri komentar deprecation agar migrasi bertahap aman.
- **Step 6: Jalankan regresi**
  - Run: `npm test -- tests/api/task-item.test.ts`
  - Run: `npm run type-check`
  - Expected: PASS.
- **Step 7: Commit**
  - `git add src/application/policies src/app/api/v1/rk-anggota src/app/api/v1/task-item src/shared/utils/check-authorization.ts tests/unit/application/policies`
  - `git commit -m "refactor(authz): move rk/task access checks into application policies"`

---

### Task 5: Standardisasi Kontrak Hasil Use Case Pilot

**Objective:** Mengurangi coupling use case terhadap HTTP concern dengan transisi bertahap ke typed error/Result.

**Files:**

- Create: `src/shared-kernel/result.ts`
- Modify: `src/core/use-cases/iku/CreateIKU.ts`
- Modify: `src/core/use-cases/iku/ListIKU.ts`
- Modify: `src/core/use-cases/tim/CreateTim.ts`
- Modify: `src/core/use-cases/tim/ListTim.ts`
- Modify: route pilot terkait agar kompatibel dengan kontrak baru.
- Test: update `tests/api/tim.test.ts` (dan test pilot lain bila diperlukan)
- **Step 1: Tentukan satu pola transisi**
  - Pilih salah satu untuk fase pilot:
    - `Result<T, E>` dengan helper `ok/err`, atau
    - throw typed errors.
  - Rekomendasi fase ini: pakai `Result` untuk meminimalkan perubahan behavior masif.
- **Step 2: Tulis failing tests untuk kontrak hasil baru**
  - Fokus ke 1 use case `CreateIKU` dan 1 use case `CreateTim` sebagai baseline.
- **Step 3: Implement `shared-kernel/result.ts`**
  - Type minimal:
    - `type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }`
    - helper constructor.
- **Step 4: Migrasi use case pilot**
  - Ubah return `{ success, ... }` menjadi `Result`.
  - Route handler adaptasi mapping Result -> HTTP response.
- **Step 5: Jalankan regression tests**
  - Run: `npm test -- tests/api/tim.test.ts tests/integration/api/iku-route-architecture.test.ts tests/integration/api/tim-route-architecture.test.ts`
  - Run: `npm run type-check`
  - Expected: PASS.
- **Step 6: Commit**
  - `git add src/shared-kernel/result.ts src/core/use-cases/iku src/core/use-cases/tim src/app/api/v1/iku src/app/api/v1/tim tests`
  - `git commit -m "refactor(core): introduce Result type for pilot use cases"`

---

### Task 6: Penataan `shared` -> Shared Kernel Minimal

**Objective:** Mengurangi mixed responsibility di `src/shared`.

**Files:**

- Modify: `src/shared/utils/check-authorization.ts`
- Modify: imports pada route/use case yang terdampak
- Create/Modify: `src/shared-kernel/*` sesuai kebutuhan util benar-benar generik
- **Step 1: Audit isi `src/shared`**
  - Klasifikasikan:
    - tetap di shared-kernel (generik)
    - pindah ke application/domain/presentation.
- **Step 2: Pindahkan util non-domain**
  - `Result`, pagination primitives, time abstractions.
  - Jangan pindahkan `cn` atau UI-specific utility ke kernel backend.
- **Step 3: Update seluruh imports yang berubah**
  - Gunakan path alias konsisten.
- **Step 4: Jalankan type check menyeluruh**
  - Run: `npm run type-check`
  - Expected: PASS.
- **Step 5: Commit**
  - `git add src/shared src/shared-kernel src/app src/core src/application`
  - `git commit -m "refactor(shared): minimize shared surface and extract shared-kernel primitives"`

---

### Task 7: Dokumentasi, Validasi Akhir, dan Rollout

**Objective:** Menutup fase implementasi dengan dokumen, verifikasi, dan rollout checklist.

**Files:**

- Modify: `docs/ARCHITECTURE.md`
- Modify: `GUIDE.md`
- Create: `docs/plan/architecture-v2-rollout-checklist.md` (opsional tapi direkomendasikan)
- **Step 1: Update dokumentasi arsitektur**
  - Tambahkan status implementasi (apa yang sudah dimigrasi, apa yang masih legacy).
  - Jelaskan pola route baru dengan contoh ringkas.
- **Step 2: Update panduan dev (`GUIDE.md`)**
  - Tambah section:
    - cara menambah typed error baru,
    - cara membuat composition root domain baru,
    - template route handler tipis.
- **Step 3: Jalankan full verification suite**
  - Run: `npm run lint`
  - Run: `npm run type-check`
  - Run: `npm test`
  - Expected: seluruhnya PASS.
- **Step 4: Final commit + PR notes**
  - Commit message contoh:
    - `docs(architecture): document incremental v2 implementation and migration guide`
  - PR wajib memuat:
    - ringkasan perubahan arsitektur,
    - daftar endpoint pilot,
    - risiko residual + next phase.

---

## 5) Quality Gates per Task

Setiap task tidak boleh lanjut ke task berikutnya sebelum:

- test baru untuk task tersebut pass,
- regression test minimal domain terkait pass,
- `npm run type-check` pass,
- tidak ada perubahan behavior API yang tidak terdokumentasi.

---

## 6) Risiko, Mitigasi, dan Rollback

### Risiko 1: Perubahan format error memecahkan UI existing

- **Mitigasi:** pertahankan field `error` string seperti saat ini, tambah field `code` sebagai additive change.
- **Rollback:** switch route pilot kembali ke mapper lama via revert commit per-task.

### Risiko 2: Policy migration mengubah akses user tanpa sengaja

- **Mitigasi:** test policy eksplisit owner/ketua/non-anggota + sample data integration.
- **Rollback:** fallback sementara ke helper lama di route tertentu (feature branch patch).

### Risiko 3: Kontrak Result type memicu ripple effect luas

- **Mitigasi:** batasi hanya 2 domain pilot dulu.
- **Rollback:** kembalikan use case pilot ke kontrak `{ success }` tanpa menghapus `Result` util.

---

## 7) KPI Keberhasilan Implementasi

- **KPI-1:** 0 endpoint pilot yang menginstansiasi repository/usecase langsung.
- **KPI-2:** 100% endpoint pilot memakai centralized error mapping.
- **KPI-3:** 100% check authz RK/Task memakai application policy.
- **KPI-4:** Seluruh test existing + test baru pass di CI.
- **KPI-5:** Waktu onboarding developer untuk menambah endpoint baru berkurang (diukur dari checklist implementasi yang lebih singkat).

---

## 8) Checklist Eksekusi Ringkas (untuk PM/Tech Lead)

- Task 1 merged
- Task 2 merged
- Task 3 merged
- Task 4 merged
- Task 5 merged
- Task 6 merged
- Task 7 merged
- Post-merge monitoring 3 hari kerja tanpa regresi API

---

## 9) Next Phase (Setelah Pilot Stabil)

- Perluas composition root + thin adapter ke domain:
  - `rk-ketua`, `proyek`, `pegawai`, `unit-kerja`, `periode`, `upload`.
- Migrasi bertahap `src/core` menjadi:
  - `src/domain` (entity/value-object/service),
  - `src/application` (use-case/policy/ports).
- Standarisasi template module baru sesuai DoD arsitektural di `docs/ARCHITECTURE.md`.