# Rencana 016 — Migrasi Arsitektur Kinara

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bawa kinara ke arsitektur kontrak lima-repo: pnpm lockfile tunggal, dependensi current, lapisan per fitur, pagar ESLint dengan allowlist menyusut, dan konversi baca web ke Server Component.

**Architecture:** Mengikuti `docs/MIGRASI-ARSITEKTUR-NEXTJS.md` (workspace root) — urutan tahap 0→4, satu tahap per PR, yang mekanis dipisah dari yang mengubah perilaku. Route `/api/v1/**` TIDAK dihapus (`kinara-mobile` memakainya); Track A hanya menghentikan halaman web memakainya.

**Tech Stack:** Next.js 16.3.3, React 19.2.8, TypeScript strict, Prisma 6.19.3→7.8, zod 3.24→4, pnpm 10.30.0, Vitest 3.

**Spec:** `../../docs/MIGRASI-ARSITEKTUR-NEXTJS.md` Bagian 1–3.3. Executor wajib baca spec + `AGENTS.md` repo ini + `../../WORKFLOW.md` sebelum mulai.

## Global Constraints

- `packageManager: pnpm@10.30.0`; nama script seragam `lint`/`type-check`/`test`/`build`.
- Satu task = satu PR = satu sesi. Tahap 1 (pemindahan folder) nol perubahan logika.
- Jangan push/merge/deploy tanpa permintaan eksplikat pemilik. Branch `refactor/**` (ci.yml memicu CI padanya).
- Invariant kinara tidak boleh rusak: Route V2 contract, soft delete + partial unique index, Redis BYPASS fallback, Menara read-only + lease/fencing, KIPAPP PARTIAL, cron fail-closed, upload security.
- Komentar kode Bahasa Indonesia, identifier Inggris.
- Working copy mengalahkan HEAD — jangan pernah reset/restore pekerjaan orang lain.

## Pra-catatan wajib (benturan yang dilaporkan, per aturan #2 spec)

1. **AGENTS.md:92-101** menyatakan penyelarasan lockfile "keputusan tersendiri yang belum diambil". Rencana ini (disetujui pemilik 2026-09-05) ADALAH keputusan itu; Task 1 memperbarui paragraf tersebut.
2. **AGENTS.md "Server state frontend wajib lewat React Query hook"** — Track B mengubahnya untuk data awal halaman; ditulis ulang di Task 8.
3. **plans/README.md "Findings considered and rejected": entri dual-lockfile** ("keputusan terdokumentasi AGENTS.md") — tergantikan oleh spec Bagian 1.5 (dicabut 2026-09-03). Indeks diperbarui bersama rencana ini.
4. **Diskrepansi spec**: spec menyebut Dockerfile "npm ci dan pnpm tercampur" — aktual murni npm. Tidak mengubah rencana; Dockerfile dikonversi penuh ke pnpm.

## Baseline terverifikasi 2026-09-05

- Dua lockfile: `package-lock.json` (492.7K) + `pnpm-lock.yaml` (303.3K); CI `cache: npm` + `npm ci` di 3 job (`quality`, `build`, `unit`); Dockerfile murni npm.
- zod `^3.24.1`, `@hookform/resolvers ^3.9.1`, `@prisma/client 6.19.3`, `bcryptjs ^2.4.3`.
- 93 route handler: 52 impor prisma langsung, 82 memanggil composition.
- 19 file `useQuery` — semua di `src/presentation/hooks/use-*.ts`.
- 10 file >600 baris (non-generated): `bulk-delegasi-kegiatan-sheet.tsx` 882, `iku/page.tsx` 828, `rk-anggota/page.tsx` 813, `rk-ketua/page.tsx` 775, `kegiatan/page.tsx` 704, `kipapp-import-service.ts` 694, `delegasi-aktivitas-sheet.tsx` 677, `task-gantt-view.tsx` 672, `dashboard-sections.tsx` 667, `proyek/[id]/page.tsx` 609.
- 603 file src, 104 file tes. `core/` bersih dari Prisma (berbeda dari menara).
- Lapisan sudah ada tapi datar: `core/{entities,errors,ports,repositories,services,use-cases}/` tanpa pengelompokan fitur.

---

### Task 0 — Larutkan diff existing

Diff milik pemilik di `execute/plans` (konfirmasi 2026-09-05): `AGENTS.md`, `next.config.ts`, `package.json`, `pnpm-lock.yaml`, `src/app/(auth)/login/page.tsx` modified; `PRODUCT.md`, `.impeccable/` untracked.

**Files:** commit yang ada, tanpa perubahan isi.

- [x] Review `git diff` + isi `PRODUCT.md` dan `.impeccable/` — pastikan bukan secret/artefak yang harus di-gitignore
- [x] Commit di `execute/plans`; pisah kode vs docs bila campuran
- [x] Branch `refactor/migrasi-0a-pnpm` dari HEAD hasil commit

Verifikasi: `git status` bersih; branch baru dibuat.

### Task 1 — Tahap 0a: lockfile tunggal + pnpm di CI & Docker

**Files:**
- Hapus: `package-lock.json`
- Modify: `.github/workflows/ci.yml` (3 job), `Dockerfile`, `AGENTS.md:92-101`

- [x] `git rm package-lock.json`
- [x] ci.yml — ketiga job ganti blok install:

```yaml
- uses: pnpm/action-setup@v4
  with:
    version: 10.30.0
- uses: actions/setup-node@v4
  with:
    node-version: 22
    cache: pnpm
- run: pnpm install --frozen-lockfile
```

  `npx prisma generate` → `pnpm db:generate`; semua `npm run X`/`npm test` → `pnpm X`.
- [x] Dockerfile: `COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./` + `RUN corepack enable && pnpm install --frozen-lockfile`; `npm run` → `pnpm run`; `npm prune --omit=dev` → `pnpm prune --prod`; `CMD ["pnpm","start"]`
- [x] AGENTS.md: hapus paragraf "Ketidakpastian terbatas — dua lockfile", ganti satu kalimat: lockfile tunggal `pnpm-lock.yaml`, CI pnpm
- [x] Verifikasi lokal: `rm -rf node_modules && pnpm install --frozen-lockfile && pnpm type-check && pnpm lint && pnpm build`
- [x] Commit: `build: single pnpm lockfile, CI and Docker to pnpm`
- [x] Push branch `refactor/migrasi-0a-pnpm`, CI hijau penuh (hanya dengan izin pemilik)

### Task 2 — Tahap 0b: zod v3 → v4 + @hookform/resolvers v3 → v5

Dipaket satu PR (resolvers v3 peer-dep zod v3). PR terpisah dari Prisma karena menyentuh seluruh `src/shared/validations/`.

**Files:** `package.json`, `pnpm-lock.yaml`, skema di `src/shared/validations/` + pemakai resolver di form.

- [x] `pnpm add zod@^4 @hookform/resolvers@^5`
- [x] Buka skill `documentation-lookup` → panduan migrasi zod v4. Titik rawan: `z.record` wajib 2 argumen, customizer `message:` → `error:`, `z.string().email()` → `z.email()`, `.strict()` semantic
- [x] `pnpm type-check` → perbaiki tiap error skema TANPA mengubah semantik validasi (test input invalid harus tetap sama merah/hijau)
- [x] Verifikasi: `pnpm type-check && pnpm lint && pnpm test:unit && pnpm build` (full `pnpm test` bila `kinara_test` tersedia)
- [x] Commit: `build: upgrade zod v4 and hookform resolvers v5`

### Task 3 — Tahap 0c: Prisma 6.19.3 → 7.8 + bcryptjs v2 → v3

Rujukan hidup Prisma 7.8: `../suaraku`, `../menara` (adapter-pg). Buka skill repo `prisma-cli` sebelum command Prisma apa pun.

**Files:** `package.json`, `pnpm-lock.yaml`, `prisma/schema.prisma` (generator block), `src/infrastructure/database/prisma/`, `AGENTS.md` (versi), `src/shared/utils/password.ts` (cek bcryptjs).

- [x] `pnpm add @prisma/client@7.8 prisma@7.8 bcryptjs@^3`
- [x] Ikuti panduan upgrade Prisma 7: generator output tetap `src/infrastructure/database/prisma/generated-client`; `prisma.config.ts` bila dimandatkan; driver adapter mengikuti pola suaraku
- [x] bcryptjs v3: cek pemakaian `hash`/`compare` di `src/shared/utils/password.ts` — v3 drop-in untuk API itu
- [x] AGENTS.md: Prisma 6.19 → 7.8, Zod 3 → 4 (baris Arsitektur + perintah terkait)
- [x] Verifikasi: `pnpm db:generate && pnpm type-check && pnpm lint && pnpm build` + `pnpm test:setup && pnpm test` (integration wajib — soft delete partial index, transaksi)
- [x] Commit: `build: upgrade prisma 7.8 and bcryptjs 3`

**Checkpoint: Tahap 0 selesai. Gerbang = CI hijau di kode belum dipindah.**

Status 2026-09-05: Task 0–3 DONE — commit 8399be6/3779df3/c274ba1 (Task 0), e3df72b (0a), 15a4b72 (0b), 420a19f (0c). Semua gerbang lokal hijau: lint 0 error, tsc 0 error, 695/695 tes, build OK. Temuan eksekusi: (1) `node-fetch-native` dependensi tak-dideklarasi yang ditutupi hoisting npm — kini devDep eksplisit; (2) validasi UUID zod v4 patuh RFC 9562 — fixture dummy diperbaiki; (3) adapter pg membuat tx paralel sesungguhnya — codegen kini berserialisasi `pg_advisory_xact_lock`; (4) barrel `generated-client.ts` menghemat 93 rewrite impor. Tahap 1 dinilai NIHIL: core/use-cases dan presentation/components sudah dikelompokkan per fitur, repositories flat-ternama-jelas tak menuntut subfolder (aturan spec). Tahap 2 selesai 2026-09-05 (commit cabb16a): pagar aktif — LAYER_ALLOWLIST 52 (semua route API), SIZE 7, CLIENT_FETCH 0; penjaga tests/unit/eslint-allowlist.test.ts; generated/ tak lagi dilint (warning 147→142). Task 6 selesai 2026-09-05 (c5a7f8e, 0264baf): composition/policies.ts mengikat 36 policy/helper ber-DB ke singleton; 52 route konversi (43 mekanis + 9 pindah query ke service); LAYER_MAX kini 0 — seluruh src/app bersih pagar. Kontrak response tak berubah (702/702).

### Task 4 — Tahap 1: susun per fitur (nol perubahan logika)

**Inventaris fitur kanonik = nama file `src/application/composition/<fitur>.ts`.**

**Files:** `git mv` isi `core/`, `infrastructure/database/repositories/`, `presentation/components/` (kecuali `ui/`) → subfolder fitur; rewrite impor di `src/`, `tests/`, `scripts/`, `prisma/`.

- [ ] Buat peta `git mv` per fitur (list dulu, tunjukkan, baru eksekusi)
- [ ] Eksekusi per batch lapisan; tiap batch rewrite impor dengan resep teruji suaraku:

```bash
grep -rl "core/use-cases/<path-lama>" src tests scripts prisma --include='*.ts' --include='*.tsx' \
  | xargs sed -i '' -e 's|core/use-cases/<path-lama>|core/use-cases/<path-baru>|g'
grep -rn "<path-lama>" src tests   # harus 0
pnpm type-check                    # gerbang sebenarnya
```

  macOS: `sed -i ''`. Folder <15 file bernama jelas TIDAK dipaksa subfolder.
- [ ] Verifikasi: `pnpm type-check && pnpm lint && pnpm test && pnpm build`; review diff = hanya move + import path
- [ ] Commit: `refactor: group core, infrastructure, presentation by feature (no logic change)`

### Task 5 — Tahap 2: nyalakan pagar ESLint

**Salin mentah** `../suaraku/eslint.config.mjs` + `../suaraku/eslint.legacy-allowlist.mjs` (termasuk `escapeGlob()`), sesuaikan.

**Files:** `eslint.config.mjs`, `eslint.legacy-allowlist.mjs` (baru), `tests/unit/eslint-allowlist.test.ts` (baru).

- [x] globalIgnores: path generated suaraku → `src/infrastructure/database/prisma/generated-client/**`
- [x] Isi allowlist via grep saat eksekusi; angka dibekukan sebagai `MAX`:
  - `LAYER_ALLOWLIST` = route `src/app/api/**` yang impor prisma/`infrastructure/database` — baseline 52, `LAYER_MAX = 52`
  - `SIZE_ALLOWLIST` = 10 file baseline (daftar di atas), `SIZE_MAX = 10`
  - `CLIENT_FETCH_ALLOWLIST` = halaman yang impor `presentation/hooks/use-*` untuk data awal — dihitung saat eksekusi, dibekukan
- [x] Pengecualian permanen `max-lines` 600: `presentation/components/ui/**`, generated-client
- [x] Cek CI via vitest `tests/unit/eslint-allowlist.test.ts`:

```ts
import { LAYER_ALLOWLIST, LAYER_MAX, SIZE_ALLOWLIST, SIZE_MAX,
         CLIENT_FETCH_ALLOWLIST, CLIENT_FETCH_MAX } from "../../eslint.legacy-allowlist.mjs";

test.each([
  ["LAYER", LAYER_ALLOWLIST.length, LAYER_MAX],
  ["SIZE", SIZE_ALLOWLIST.length, SIZE_MAX],
  ["CLIENT_FETCH", CLIENT_FETCH_ALLOWLIST.length, CLIENT_FETCH_MAX],
] as const)("%s allowlist %d <= MAX %d", (_nama, n, max) => {
  expect(n).toBeLessThanOrEqual(max);
});
```

- [x] Verifikasi: `pnpm lint` hijau dengan seluruh pelanggaran lama ter-allowlist; `pnpm test:unit && pnpm build`
- [x] Commit: `lint: architecture fence with shrinking allowlist`

**Status "sudah dimigrasi" tercapai di sini.** Tugas 6–9 = tahap 3–4, boleh menyeberangi minggu.

### Task 6 — Tahap 3 Track A: 52 route → composition (pola per-PR)

82 dari 93 route sudah memanggil composition — mayoritas menghapus jalur kedua, bukan menulis baru. Route tetap ada untuk `kinara-mobile`.

Pola tiap PR (exemplar; ulangi sampai `LAYER_MAX = 0`):
- [x] Pilih route dari `LAYER_ALLOWLIST` (prioritas dual-path composition+prisma)
- [x] Pindahkan query prisma ke repository/use case mengikuti Route V2: `withErrorMapping()` → auth → zod → policy → composition → `unwrap()` → invalidasi cache setelah write → `ok()`/`created()`/`noContent()`
- [x] Hapus impor prisma + entri allowlist; **`LAYER_MAX` turun** (cantumkan di pesan commit, gaya menara)
- [x] Verifikasi: `pnpm lint && pnpm type-check` + test API terkait di `tests/api/` — kontrak response `{success,data}`/`{error,code}` untuk mobile tidak berubah

### Task 7 — Tahap 3 Track B: 19 halaman useQuery → Server Component (pola per-PR)

Pekerjaan terbesar rencana. Satu halaman per PR.

Progress: 15/15 — pilot `/pegawai/[id]` (0533ebb), `/delegasi-tugas` (8b9a43c: siklus batch tetap klien karena dimutasi), `/bahan` (8ac6021: halaman tabel pertama — filter/paginasi → `searchParams` + `<Suspense>`; list+tags resolve server, mutasi dialog klien + `router.refresh()`), `/laporan-bulanan` (f7d40f7: filter tahun/bulan → `searchParams` (`?tahun=all` = semua, tanpa param = tahun berjalan); paritas otorisasi route — non-admin `viewerScoping` via `getKetuaTimIds`; dropdown tim dialog generate tetap hook klien), `/laporan-bulanan/[id]` (071ea86: render statis penuh di RSC — hanya toolbar Kembali/Cetak client; paritas 404/403 → state "tidak ditemukan" via `evaluateLaporanBulananAccessPolicy`), `/proyek` (c8a2131: list+stats via RSC `Promise.all` — paritas scope fail-closed route (`__no_pegawai__`); parser = `ProyekListQuerySchema.safeParse` langsung; view mode lokal; mutasi inline status/tanggal klien + `router.refresh()`; query pendukung dialog (rkKetua/pegawai/anggotaTim) tetap hook klien), `/pegawai` (240861b: mapping DTO **reuse `toPegawaiListItemDto` route** — kontrak list identik; gate `canAccessPegawai` → render kosong paritas 403; scope fail-closed; parser `pegawaiFilterSchema.safeParse`; kartu sync Menara + `readOnly` gate tetap klien, `canSyncMenara` dari server; dialog modal self-contained → `onClose` + `router.refresh()`; sync sukses → `onSuccess` refresh), `/rencana-kinerja` (1927c51: periode via `getCachedPeriodeKinerja({page:1,limit:20})` paritas default schema; hierarki via use case + `unwrap` **tanpa mapping DTO** (route juga tanpa); error use case → prop `loadError` kartu "Gagal memuat data" paritas `isError`; expand/collapse + expandAll/collapseAll lokal; halaman read-only tanpa mutasi), `/task` (ad5d8d0: 5 fetch RSC — aktivitas via `toAktivitasListItemDto` mapping paritas route + scope fail-closed + `pegawaiId` session sebagai filter (hook lama selalu mengirim), tim `getScopedTimFilters`, kegiatan scope, siklus gating `getAccessibleSiklusTimIds`/`isAdminOrHR` (403/401 hook → list kosong), rk-anggota DTO hanya view kanban/kalender (`?view=`), limit paritas: tim/kegiatan 100, aktivitas 20, rk-anggota default schema 20; aktivitas+tim skip bila tanpa pegawai (paritas `enabled`); view/`q`/status/kegiatan/tim/siklus/page → searchParams; assigneeScope & groupByTim tetap state klien (filter sisi klien paritas lama); mutasi sukses → `router.refresh()`), `/tim` (e08cc5a: list via RSC `getScopedTimFilters` paritas route, `search`→`name`, isActive map all/active/inactive, limit 20; `q`/`status`/`page` → searchParams; `isAdminUser` = `isAdminOrHR(session)` dari server; data pendukung dialog mutasi (pegawai AKTIF, IKU, `useAnggotaTimList` terpilih) tetap hook klien; mutasi sukses → `router.refresh()`; stats/create multi-step/toggle ketua/toast tetap klien), `/proyek/[id]` (5b901b3: detail via `findDetailByIdInScope` paritas route GET — null → UI "Proyek tidak ditemukan"; RK anggota DTO + kegiatan via composition scope fail-closed, schema defaults paritas hook; `?tab=anggota` auto-open dialog tetap jalan via prop; mutasi proyek/RK/kegiatan + tutup AssignTaskDialog → `router.refresh()`; pegawai & anggota tim (dialog support) tetap hook klien; stub add/remove member proyek dipertahankan), `/kegiatan` (8affade: list via composition scope fail-closed + schema defaults paritas hook, filter q/proyek/page URL-driven, proyek list limit 100 untuk filter/stats; dialog CRUD kegiatan + assign/unassign RK dipisah ke `kegiatan-list-dialogs.tsx` demi max-lines; RK anggota per proyek terpilih & join RK kegiatan tetap hook klien; mutasi sukses → `router.refresh()`), `/rk-ketua` (549c2e1: list via repository scoped paritas route — findAllInScope+countInScope, filter iku/tim URL-driven searchParams, search tetap filter lokal paritas lama, tanpa paginasi UI paritas limit 20; IKU via canAccessIKU+unitScopeOf fallback 403→kosong, tim via resolveListTimUseCase+getScopedTimFilters; dialog CRUD dipisah `rk-anggota/rk-anggota-list-dialogs`-pola; canApprove role PPK prop dari RSC; aksi ajukan DIAJUKAN tetap confirm() klien; mutasi sukses → `router.refresh()`), `/rk-anggota` (1d9fa92: list via resolveListRKAnggotaUseCase paritas route + DTO mapper `toRKAnggotaListItemDto` diimpor dari route module — shape FE terjaga; filter q/status/proyek/page URL-driven debounce 300ms; stats jendela 100 baris paritas lama; proyekList limit 100 dari resolveListProyekUseCase (lookup tabel + resolusi tim proyek→rkKetua→tim); opsi status dialog dinamis admin/atasan atau ketua tim via useAnggotaTimList tetap hook klien; pemanggilan usePegawaiList mati dihapus; pegawai session = pilihan awal anggota), `/iku` (ec1adde: list via resolveListIKUUseCase paritas route — canAccessIKU gate + unitScopeOf readUnitIds, 403 → list kosong halaman tetap render; toJSON sudah bawa tim+_count.rkKetua tanpa DTO mapper; filter q/tim/periode/page URL-driven debounce 300ms; default filter periode aktif di-resolve server-side paritas useEffect lama (param `periode` kosong → aktif, "all" → semua); periode via getCachedPeriodeKinerja (service cache route); tim via getScopedTimFilters limit 20; stats dihitung klien dari window halaman paritas lama). — pola: RSC resolve use case via composition, DTO via JSON round-trap `toJSON()` (kontrak tanggal ISO identik respons API), interaksi ke `<Domain>Client`, `loading.tsx` jaga UX, policy paritas route API (bahan: `viewerPegawaiId` agar PERSONAL hanya terlihat pembuatnya). Semua halaman target selesai. Otomatis memecah `iku` 828, `rk-anggota` 813, `rk-ketua` 775, `kegiatan` 704, `proyek/[id]` 609 → `SIZE_MAX` ikut turun.

Pola tiap PR:
- [x] `page.tsx` jadi async Server Component: resolve use case via `application/composition/`, oper data sebagai props ke komponen klien
- [ ] Interaksi tabel (filter/urut/halaman) → `searchParams` + `<Suspense>`; BUKAN useQuery
- [ ] React Query hanya untuk kebutuhan klien sejati (polling notifikasi, optimistic update, infinite scroll, autocomplete) — hook demikian dipertahankan
- [ ] Hapus halaman dari `CLIENT_FETCH_ALLOWLIST`; `MAX` turun; `SIZE_ALLOWLIST` berkurang bila file terpecah
- [ ] Verifikasi: `pnpm lint && pnpm type-check && pnpm test` + smoke manual halaman

Sisa `SIZE_ALLOWLIST` non-halaman (`bulk-delegasi-kegiatan-sheet`, `delegasi-aktivitas-sheet`, `task-gantt-view`, `dashboard-sections`, `kipapp-import-service`) dipecah PR terpisah sampai `SIZE_MAX = 0`.

### Task 8 — Tahap 4: dokumen

- [x] `docs/refactor/ARCHITECTURE.md` — adaptasi `../suaraku/docs/refactor/ARCHITECTURE.md`, pengecualian khas kinara (route /api/v1 = kontrak first-class kinara-mobile, mutasi klien tetap lewat route + router.refresh tanpa Server Action, core/ datar; SIZE_MAX dibersihkan 7→3 — 4 entri halaman stale setelah konversi)
- [x] AGENTS.md: tulis ulang aturan server state (data awal halaman = Server Component lewat composition; React Query = kebutuhan klien sejati); pointer ke ARCHITECTURE.md
- [x] `plans/README.md`: status 016
- [x] Commit: `docs: architecture contract and AGENTS.md alignment`

### Task 9 — Gerbang selesai (repo bertes)

- [x] `pnpm lint && pnpm type-check && pnpm test && pnpm build` hijau
- [x] `MAX` ketiganya tercatat, tak pernah naik (akhir: LAYER 0, CLIENT_FETCH 0, SIZE 3 — turun dari 10)
- [x] Jalankan aplikasi, telusuri rute utama: login, satu halaman daftar, satu mutasi, satu endpoint mobile

  Smoke `pnpm start` http://localhost:3000 menemukan 2 isu, keduanya selesai:
  (1) **bug `isSecureAuthCookie`** — NODE_ENV production + http membuat `getSafeSession`
  mencari cookie `__Secure-authjs.session-token` yang tak pernah di-set Auth.js
  (penamaan mengikuti protokol URL — @auth/core init.js) → semua RSC redirect
  /login meski session valid. Fix: prefix mengikuti protokol `AUTH_URL`;
  test `tests/unit/infrastructure/auth/session-cookies.test.ts`.
  (2) `.env` lokal melanggar kontrak sendiri — AUTH_SECRET/NEXTAUTH_SECRET 31 byte
  (< 32) → login mobile 500 di `signMobileToken`. Diperbaiki jadi 44 byte
  (env lokal, tak ter-commit; backup `.env.bak-smoke`; session web lama invalid,
  re-login). Verifikasi ulang: login web + konten /iku /rk-anggota /tim /pegawai
  /dashboard ter-stream, login mobile bearer + /auth/me 200, mutasi create IKU
  201 + delete 200 (soft delete), kontrak response utuh.

**Dilewati:** Tahap 5 spec (kinara punya 104 file tes). **Di luar lingkup** (spec Bagian 4): paket bersama `Result`/helper HTTP, ekstraksi `menara-client`.
