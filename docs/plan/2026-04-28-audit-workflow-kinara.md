# Audit & Remediation Workflow Kinara

> Status: **DRAFT / pending approval**
> Tanggal: 2026-04-28
> Scope: pull terbaru + audit menyeluruh efisiensi workflow (backend, frontend, bisnis)

## 1. Status Repo & Pull

- Local `main` di belakang `origin/main` 3 commit (fast-forward, no conflict).
- Commits incoming:
  - `2c5353e` feat(task): revamp task page (inline create + dropdown UI)
  - `e6e4449` refactor(pegawai): type safety guards
  - `1655372` refactor(pegawai): extract modals → komponen standalone
- Working tree: ada `M CLAUDE.md` lokal dan untracked `Laporan_Pengembangan_Aplikasi_Kinara.pdf`.

**Aksi:** `git stash` perubahan `CLAUDE.md` → `git pull --ff-only` → `git stash pop` → review konflik manual jika ada.

## 2. Hasil Audit (Ringkasan Inefisiensi per Layer)

### A. Backend / API


| #   | Severity | Lokasi                                                                                     | Inefisiensi                                                                                                                                                                                                        |
| --- | -------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1  | HIGH     | `src/app/api/v1/task-item/route.ts` (~L59-67)                                              | `getAccessibleRKAnggotaIds` dipanggil tapi `accessibleIds` tidak dipakai memfilter list — overhead murni + potensi bocor data                                                                                      |
| A2  | HIGH     | `src/app/api/v1/task-item/bulk/route.ts` (L53-59)                                          | Auth check serial per `rkAnggotaId` (k query) — harusnya 1 query `IN (...)`                                                                                                                                        |
| A3  | HIGH     | `src/core/use-cases/task-item/BulkCreateTaskItem.ts` (L56-60) + `PrismaTaskItemRepository` | Loop `codeExists` per item (N query). `createMany` masih row-by-row                                                                                                                                                |
| A4  | HIGH     | `src/app/api/v1/proyek/route.ts`, `src/app/api/v1/rk-ketua/route.ts`                       | Hanya cek authenticated, belum ada policy guard role/ketua. Risiko privilege escalation                                                                                                                            |
| A5  | MEDIUM   | ~23 route file                                                                             | Belum adopsi `withErrorMapping` + composition root V2; `try/catch` manual + instansiasi repo langsung di route                                                                                                     |
| A6  | MEDIUM   | `ListIKU`, `ListProyek`, `ListTaskItem`, dst                                               | `findAll` + `count` sequential, bukan `Promise.all` / `$transaction`                                                                                                                                               |
| A7  | MEDIUM   | Semua `Prisma*Repository.generateNextCode`                                                 | Fetch semua code lalu regex-scan in-memory → mahal saat data tumbuh                                                                                                                                                |
| A8  | MEDIUM   | `Prisma*Repository.findById` (IKU, Proyek, RKAnggota, TaskItem, UnitKerja, Pegawai)        | Tidak konsisten filter `deletedAt: null`                                                                                                                                                                           |
| A9  | MEDIUM   | `prisma/schema.prisma`                                                                     | Index non-unique kurang untuk filter umum: `Proyek(picId,deletedAt)`, `TaskItem(rkAnggotaId,status,deletedAt)`, `RKAnggota(pegawaiId,deletedAt)`, `RKKetua(timId,deletedAt)`, `PeriodeKinerja(isActive,deletedAt)` |


### B. Frontend / UX


| #   | Severity | Lokasi                                                                                                                                | Inefisiensi                                                                                                                        |
| --- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| B1  | HIGH     | `src/app/(dashboard)/proyek/page.tsx`, `src/app/(dashboard)/rk-anggota/page.tsx`                                                      | Fetch all + filter & search di client. Harus push `search`/`status` ke server                                                      |
| B2  | HIGH     | `src/app/(dashboard)/proyek/[id]/page.tsx`                                                                                            | `usePegawaiList()` di-fetch upfront padahal hanya untuk modal edit PIC — perlu lazy via `enabled: open`                            |
| B3  | HIGH     | Pages monster: `pegawai/page.tsx` (~~1354), `proyek/[id]/page.tsx` (~~1142), `tim/page.tsx` (~~1051), `pegawai/[id]/page.tsx` (~~901) | Campur fetch + UI + modal, sulit maintain. Pegawai sudah mulai di-extract di commit `1655372`                                      |
| B4  | MEDIUM   | List pages (`iku`, `tim`, `rk-ketua`, `task`, `pegawai`, ...)                                                                         | Search & filter tidak server-side; pagination/state tidak disimpan di URL → tidak shareable / refresh-safe                         |
| B5  | MEDIUM   | Hooks mutation `use-*.ts`                                                                                                             | Hanya `use-task-item` pakai optimistic update; lainnya `mutate→invalidate→refetch`. `useRemoveAnggotaTim` invalidate terlalu lebar |
| B6  | MEDIUM   | `src/app/`**                                                                                                                          | Tidak ada `loading.tsx`/Suspense boundary; skeleton tidak konsisten antar list page                                                |
| B7  | MEDIUM   | Mutation handler tersebar                                                                                                             | Error handling campur (`formError` vs `console.error` vs `catch` kosong) — perlu util terpadu                                      |


### C. Workflow Bisnis & Information Architecture


| #   | Severity | Lokasi                                                                 | Inefisiensi                                                                                                                                                               |
| --- | -------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | HIGH     | `src/app/(dashboard)/capaian/page.tsx`                                 | Halaman redirect ke dashboard — flow pelaporan capaian end-to-end belum ada                                                                                               |
| C2  | HIGH     | `src/presentation/components/dashboard/dashboard-data.ts`              | KPI dashboard masih dummy untuk semua role                                                                                                                                |
| C3  | HIGH     | `src/presentation/components/layout/sidebar.tsx`, `mobile-sidebar.tsx` | Nav role-based tidak menggabungkan `isKetuaTim` — `PEGAWAI` yang merupakan ketua kehilangan menu RK Ketua/Proyek                                                          |
| C4  | HIGH     | `CLAUDE.md` (L196-216, L237)                                           | **Dokumentasi out-of-sync**: hierarki masih cantumkan `IKIAnggota`, padahal schema aktual `TaskItem.rkAnggotaId` langsung. Tabel models & authorization rules juga keliru |
| C5  | MEDIUM   | Form `RKStatus` di RK Ketua/Anggota                                    | Dropdown bebas (DRAFT→FINAL, dll) tanpa state machine guard. Bisa mundur dari FINAL                                                                                       |
| C6  | MEDIUM   | Semua form create child (RK Ketua, Proyek, RK Anggota, Task)           | Parent dipilih ulang setiap form. Konteks periode aktif/tim tidak di-share global                                                                                         |
| C7  | MEDIUM   | Detail pages                                                           | Breadcrumb minim; tidak ada deep-link parent chain (Task → RK → Proyek → RK Ketua → IKU)                                                                                  |
| C8  | MEDIUM   | Endpoint `/api/v1/periode` & sidebar                                   | Hanya GET list — tidak ada UI manage/activate periode. Onboarding periode baru belum ada wizard                                                                           |
| C9  | LOW      | Bulk creation                                                          | Tersedia hanya di task; perencanaan (RK/Proyek) belum punya template/bulk                                                                                                 |


### Fokus 10 inefisiensi paling impact (HIGH)

```mermaid
flowchart LR
  subgraph HighImpact["HIGH severity"]
    direction TB
    P1[A1 task list filter wasted]
    P2[A2 bulk task auth N queries]
    P3[A3 bulk create N+1]
    P4[A4 endpoint tanpa policy]
    P5[B1 client-side filter list]
    P6[B2 over-fetch pegawai]
    P7[B3 page monster]
    P8[C1 capaian missing]
    P9[C2 dashboard dummy]
    P10[C3 nav role+ketua mismatch]
    P11[C4 docs out-of-sync IKIAnggota]
  end
```



## 3. Remediation Roadmap (PR Bertahap)

### PR-1 — Pull + Doc Sync (quick, low-risk)

- `git stash` lokal CLAUDE.md → `git pull --ff-only` → `git stash pop`.
- Update `CLAUDE.md`:
  - Hapus `IKIAnggota` dari hierarki, tabel "Key Models", "Authorization Rules", dan tabel "Implemented Domains" jika folder `iki-anggota` tidak lagi ada (verifikasi).
  - Hierarki final 5-level: IKU → RKKetua → Proyek → RKAnggota → TaskItem.
- Catat di `GUIDE.md` perubahan hierarki bila perlu.

### PR-2 — Backend HIGH

- **A1:** gunakan `accessibleIds` sebagai filter `rkAnggotaId IN (...)` di task-item GET.
- **A2:** refactor `task-item/bulk/route.ts` ke 1 query policy untuk seluruh `rkAnggotaId` set.
- **A3:**
  - `BulkCreateTaskItem`: 1 query `findMany({ where: { rkAnggotaId, code: { in: codes }}})` untuk validasi, lalu `prisma.taskItem.createMany`.
  - Tambah method native `createMany` di repository.
- **A4:** policy guard di route `proyek` dan `rk-ketua` (PPK/Admin/Ketua write; member read; Auditor read-only) memakai pola `application/policies` yang sudah ada.

### PR-3 — Frontend HIGH

- **B1:**
  - Tambah filter `search` & `status` di hooks/API `proyek` + `rk-anggota`.
  - Pindahkan filter dari `useMemo` client → query param.
  - Debounce 300 ms di input search.
- **B2:** `usePegawaiList` di `proyek/[id]/page.tsx` → `enabled: editPicOpen`.
- **B3 (partial):** lanjut ekstraksi modal pola `1655372` ke `tim/page.tsx` & `proyek/[id]/page.tsx`.

### PR-4 — V2 Consolidation & N+1 Cleanup

- **A5:** migrasi semua route domain (`proyek`, `rk-ketua`, `rk-anggota`, `task-item`, `pegawai`, `unit-kerja`, `periode`) ke `withErrorMapping` + composition root + `api-response`.
- **A6:** `findAll + count` → `Promise.all` atau method `findWithCount` di repository.
- **A7:** ganti regex-scan code dengan `findFirst({ where: { ..., code: { startsWith: prefix }}, orderBy: { code: 'desc' }, take: 1 })`.
- **A8:** standar dua method `findById` (active) vs `findByIdIncludingDeleted`, konsisten di seluruh repo.
- **A9:** migration baru `add_indexes_for_filter_paths`.

### PR-5 — Workflow & UX

- **C3:** sidebar fetch `useCheckKetua` di shell + kombinasikan dengan role saat build menu. Auditor → menu monitoring/capaian read-only.
- **C5:** state machine `RKStatus` di entity (`RKKetua.update`, `RKAnggota.update`) + dropdown UI mengikuti status saat ini.
- **C6:**
  - Global `PeriodeContext` provider di shell, default ambil periode aktif.
  - Form create child: parent prefilled+locked saat dibuka dari parent detail.
- **C7:** breadcrumb komponen reusable + parent-chain link di detail page.

### PR-6 — Capaian & Dashboard Data (lebih besar)

- **C1:** implementasi `/capaian` — agregasi capaian per level (Task → RK Anggota → Proyek → RK Ketua → IKU). Use case `ComputeCapaian` di domain. View dengan filter periode/tim/pegawai + drill-down.
- **C2:** hubungkan KPI dashboard role ke aggregator, retire `dashboard-data.ts` bertahap (PPK → Atasan → Pegawai → Auditor).
- **C8 (opsional):** wizard onboarding periode (create + activate + clone IKU template + readiness check).

### PR-7 — URL State, Skeleton, Error, Optimistic

- **B4:** `useSearchParams` untuk filter/page di list utama (pola sudah ada di `proyek/[id]` tab).
- **B5:** optimistic update untuk status update ringan (proyek/RK/tim). Audit invalidation `useRemoveAnggotaTim`.
- **B6:** `loading.tsx` per route segment + standardisasi skeleton.
- **B7:** util `handleMutationError(err, opts)` terpadu (toast + optional inline form error).

## 4. Verifikasi Selesai (per PR)

- `npm run lint`, `npm run type-check`, `npm test`.
- Manual smoke test sesuai `GUIDE.md` untuk path yang berubah.
- PR-2 / PR-3 / PR-4: tambah test di `tests/api/` untuk endpoint yang dimodifikasi.
- Login per role (PPK / Ketua / Anggota / Auditor) sebelum merge.

## 5. Catatan

- Dokumen ini adalah snapshot temuan + roadmap; menunggu approval sebelum dieksekusi.
- Eksekusi dimulai dari **PR-1** (pull + doc sync) sebagai langkah paling aman, lalu konfirmasi sebelum lanjut.
- Jika ada PR yang ingin di-skip atau diprioritaskan berbeda, sebutkan sebelum eksekusi.

## 6. Todo

- PR-1: Pull main + sinkronkan CLAUDE.md (hapus IKIAnggota, fix hierarki/tabel)
- PR-2: Backend HIGH — fix accessibleIds task-item, bulk auth single-query, BulkCreate N+1, policy guard proyek/rk-ketua
- PR-3: Frontend HIGH — server-side search/filter (proyek, rk-anggota), lazy fetch pegawai, lanjut modular pegawai pattern
- PR-4: V2 consolidation — migrasi semua route ke withErrorMapping + composition root, Promise.all findAll+count, optimize generateNextCode, soft-delete consistency, index Prisma
- PR-5: Workflow/UX — nav role+ketua, RKStatus state machine, PeriodeContext global, breadcrumb parent-chain
- PR-6: Capaian aggregation page + retire dummy dashboard data role-by-role
- PR-7: URL state untuk list, skeleton/loading.tsx standar, optimistic mutation, util error handler terpadu

