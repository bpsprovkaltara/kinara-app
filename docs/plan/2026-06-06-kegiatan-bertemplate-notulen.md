# Rencana: Fitur Kegiatan Bertemplate (Rapat/Apel/Sosialisasi/Internalisasi) + Notulen Kolaboratif

> Status: **DRAFT / brainstorming** — belum disetujui untuk implementasi. Tanggal: 2026-06-06.
> Branch: `claude/meeting-notes-brainstorm-odxGc`.

## Context

Ketua tim butuh membuat kegiatan khusus seperti **Rapat / Apel / Sosialisasi / Internalisasi**
(dan ke depan **Supervisi / Pelatihan**, dll). Saat ini modul `kegiatan` hanya CRUD biasa dan tidak
punya konsep "jenis kegiatan" maupun daftar peran/agenda. Mekanisme yang diinginkan mirip
**delegasi tugas** (`SiklusPenugasan` → `Aktivitas` via `/aktivitas/bulk`) tetapi **digerakkan
template**: setiap jenis kegiatan punya daftar peran/aktivitas baku, ketua tim tinggal **assign
nama pegawai** ke tiap peran. Pada kegiatan tersebut perlu fitur **catat notulen kolaboratif**
(setiap peserta menyumbang catatan), dan saat difinalkan notulen otomatis menjadi **Bahan** yang
ter-attach ke kegiatan.

### Temuan kondisi codebase (hasil eksplorasi)

- **Delegasi tugas** sudah ada: `SiklusPenugasan` → `Aktivitas` (assigned ke `RKAnggota`), endpoint
  bulk `/api/v1/aktivitas/bulk` (`bulkDelegasiSchema`), halaman ketua `/delegasi-tugas`. Ini acuan UX
  "assign nama-nama".
- **Modul `bahan` sudah lengkap**: `Bahan` (judul, deskripsi, url/filePath, tags, scope
  PERSONAL/UNIT) + tabel link `KegiatanBahan` (`@@unique([kegiatanId, bahanId])`),
  `PrismaBahanRepository.attachToKegiatan(...)`, `CreateBahanUseCase`. Jadi "notulen masuk bahan"
  tinggal create Bahan + attach. `CreateBahanDTO` butuh `unitKerjaId`.
- **Kegiatan** punya field `catatan`, dan ada label enum `JenisAktivitas.RAPAT_KOORDINASI`.
- ⚠️ **Tidak ada infra realtime** (tanpa websocket/yjs/liveblocks; Redis hanya cache). Co-editing
  ala Google Docs = proyek besar terpisah → tidak dipilih.

### Keputusan desain (dikonfirmasi user)

1. **Model**: perluas modul Kegiatan (`jenis` enum) + entitas peran baru. Generik agar jenis kegiatan
   baru (supervisi/pelatihan) ditambah lewat template, **bukan** hardcode rapat saja. **Tidak**
   memakai `Aktivitas` (terikat lifecycle penilaian kinerja — jangan dicampur).
2. **Template dikelola di DB** (CRUD), bukan konstanta. Seed default untuk 4 jenis awal.
3. **Notulen = kolaboratif berbasis entri** (1 row per kontribusi). Polling TanStack Query
   (`refetchInterval`), bukan realtime.
4. **Auto-export ke Bahan saat finalisasi**.

Default implementasi (tak perlu konfirmasi lagi): finalize idempotent (tanpa shared tx); hanya
**ketua tim/admin** yang finalize; template global dimiliki admin, template unit dimiliki ketua;
penulis hanya boleh edit entri sendiri, notulis/ketua boleh kurasi.

## Pola yang direuse (jangan bikin baru)

- Konvensi layer end-to-end ikut `Kegiatan`/`Bahan`: entity immutable (`toJSON`),
  `I<Entity>Repository` + DTO/Filter, use case `execute()→{success,...}`, `Prisma<Entity>Repository`
  (`toDomain`, `includeShape`, filter `deletedAt:null`), composition root `resolve<Action>UseCase()`,
  hook `use-<domain>.ts`.
- **Route baru pakai gaya terbaru** sesuai CLAUDE.md: `withErrorMapping` + `AppError`
  (`src/interface-adapters/http/*`, `src/application/errors/*`) + `ok/created/noContent`.
- **Auth**: `getPegawaiIdFromSession`, admin `PPK/ADMIN_HR`, gate ketua
  `isKetuaTim(prisma, pegawaiId, timId)` (`src/shared/utils/check-authorization.ts`); traversal
  Kegiatan→Proyek→RKKetua→Tim mengikuti `src/application/policies/access-kegiatan-policy.ts`.
- **Export bahan**: reuse `CreateBahanUseCase` + `PrismaBahanRepository.attachToKegiatan(kegiatanId,
  {bahanId, catatan, addedById})`. `unitKerjaId` diresolusi via Kegiatan→Proyek→RKKetua→Tim.unitKerjaId.
- **UX assign peran** meniru `bulk-delegasi-kegiatan-sheet.tsx` + `/api/v1/aktivitas/bulk`, termasuk
  guard "pegawai harus anggota tim aktif".
- `invalidatePlanningViews()` dipanggil setelah mutasi (konsisten dgn bulk delegasi).

## Perubahan Prisma (`prisma/schema.prisma`) — migrasi additif tunggal

Aman tanpa backfill (semua kolom baru nullable / berdefault).
Migrasi: `prisma migrate dev --name add_jenis_kegiatan_notulen`.

- **Enum** `JenisKegiatan { UMUM(default) RAPAT APEL SOSIALISASI INTERNALISASI SUPERVISI PELATIHAN }`,
  `NotulenStatus { DRAFT FINALIZED }`.
- **Kegiatan** (perluas): `jenis JenisKegiatan @default(UMUM)`, `templateId String?`, relasi
  `template`, `peran PeranKegiatan[]`, `notulen Notulen?`, index `@@index([jenis, deletedAt])`.
- **TemplateKegiatan**: `jenis`, `name`, `description?`, `unitKerjaId?` (null=global), `isSystem`,
  `isActive`, `sortOrder`, audit + `deletedAt`. `@@unique([jenis, name, unitKerjaId, deletedAt])`.
- **TemplateKegiatanItem**: `templateId`, `label`, `description?`, `isNotulis`, `isRequired`,
  `sortOrder`, `deletedAt`. onDelete Cascade dari template.
- **PeranKegiatan** (roster terinstansiasi): `kegiatanId`, `templateItemId?` (provenance),
  `label`+`isNotulis` **disnapshot** dari item (edit template tak ubah riwayat), `pegawaiId?`
  (null=slot kosong), `sortOrder`, `deletedAt`.
- **Notulen** (1:1 kegiatan): `kegiatanId @unique`, `status`, `ringkasan?`, `finalizedAt?`,
  `finalizedById?`, `bahanId?` (hasil export), relasi `entries`, `bahan?`.
- **NotulenEntry**: `notulenId`, `peranKegiatanId?` (link ke agenda/peran), `authorPegawaiId`,
  `content`, `isPinned`, `sortOrder`, `deletedAt`. `@@index([notulenId, deletedAt, createdAt])`.
- Back-relations: `Pegawai.peranKegiatan/notulenEntries`, `Bahan.notulen`, `UnitKerja.templateKegiatan`.

## File per layer (ringkas)

- **Entities** `src/core/entities/`: `TemplateKegiatan.ts`, `TemplateKegiatanItem.ts`,
  `PeranKegiatan.ts`, `Notulen.ts` (`canAddEntry()`, `markFinalized()`), `NotulenEntry.ts`; perluas
  `Kegiatan.ts` (props `jenis`,`templateId`).
- **Repo interfaces** `src/core/repositories/`: `ITemplateKegiatanRepository` (CRUD + item ops),
  `IPeranKegiatanRepository` (`instantiateFromTemplate`, assign/unassign, ad-hoc, reorder),
  `INotulenRepository` (`getOrCreateByKegiatan`, entries CRUD, `updateStatus`, `setBahan`).
- **Prisma repos** `src/infrastructure/database/repositories/`: `PrismaTemplateKegiatanRepository`,
  `PrismaPeranKegiatanRepository` (instantiate dalam `$transaction`, idempotent jika roster sudah ada),
  `PrismaNotulenRepository` (`getOrCreate` upsert by kegiatanId; include author `{id,namaLengkap,nip}`).
- **Use cases** `src/core/use-cases/`:
  - `template-kegiatan/`: Create/List/Get/Update/Delete (blokir delete `isSystem`), Add/Update/Remove item.
  - `kegiatan/`: `InstantiatePeranFromTemplate`, `AssignPeranPegawai`, `UnassignPeranPegawai`,
    `AddAdHocPeran`, `RemovePeran`, `ListPeranByKegiatan`; perluas `CreateKegiatan` (terima
    `jenis`+`templateId`, instantiate roster bila template diberikan).
  - `notulen/`: `GetNotulenByKegiatan`, `AddNotulenEntry`, `UpdateNotulenEntry`, `DeleteNotulenEntry`,
    `UpdateNotulenRingkasan`, **`FinalizeNotulen`** (orkestrator export).
- **Validations** `src/shared/validations/`: `template-kegiatan.validation.ts`,
  `peran-kegiatan.validation.ts` (incl. `bulkAssignPeranSchema`), `notulen.validation.ts`; perluas
  `kegiatan.validation.ts` (`jenis?`,`templateId?`).
- **Composition** `src/application/composition/`: `template-kegiatan.ts`, `notulen.ts`, perluas
  `kegiatan.ts`.
- **Policies** `src/application/policies/`: `access-notulen-policy.ts`
  (`evaluateNotulenParticipantPolicy → {allowed,isKetua,isNotulis,isParticipant,isAdmin}`), helper
  `assertKetuaOfKegiatan(prisma, pegawaiId, kegiatanId)`.
- **API routes** `src/app/api/v1/` (gaya `withErrorMapping`):
  - `template-kegiatan/route.ts`, `[id]/route.ts`, `[id]/items/route.ts`, `[id]/items/[itemId]/route.ts`.
  - `kegiatan/[id]/peran/route.ts` (GET list / POST instantiate|ad-hoc), `peran/bulk/route.ts`,
    `peran/[peranId]/route.ts`.
  - `kegiatan/[id]/notulen/route.ts` (GET getOrCreate+entries = endpoint polling / PATCH ringkasan),
    `notulen/entries/route.ts`, `notulen/entries/[entryId]/route.ts`, `notulen/finalize/route.ts`.
- **Hooks** `src/presentation/hooks/`: `use-template-kegiatan.ts`, `use-peran-kegiatan.ts`,
  `use-notulen.ts` (`useNotulen(kegiatanId,{refetchInterval:7000})` + mutasi invalidasi).
- **UI** (perluas area kegiatan, jangan fork modul): tab **Peran** & **Notulen** di detail kegiatan
  non-UMUM; `pilih-template-sheet.tsx`, `assign-peran-table.tsx` (prefilled + combobox pegawai/baris),
  `notulen-entry-list.tsx`, `notulen-composer.tsx`, tombol finalize; halaman admin
  `src/app/(dashboard)/template-kegiatan/page.tsx` + `template-editor-sheet.tsx`.

## Alur Finalize → Bahan (`FinalizeNotulenUseCase`)

1. Load notulen; jika `FINALIZED` → `AppError('CONFLICT')` (idempotent).
2. Load entries (pinned dulu, lalu createdAt) + roster peran + header kegiatan.
3. Resolusi `unitKerjaId` via Kegiatan→Proyek→RKKetua→Tim; null → `AppError('VALIDATION_ERROR')`.
4. Compile **markdown** ke `Bahan.deskripsi` (tanpa generate file untuk MVP): judul jenis+nama,
   tanggal/lokasi, daftar Peran, Ringkasan, daftar Catatan (grup per peran bila ada).
5. `CreateBahanUseCase.execute({unitKerjaId, judul, deskripsi, scope:'UNIT', tags:['notulen', jenis], createdById})`.
6. `attachToKegiatan(kegiatanId, {bahanId, catatan:'Notulen otomatis', addedById})`.
7. `updateStatus(FINALIZED)` + `setBahan(bahanId)` + `finalizedAt/ById`. Return bahan+notulen.

Atomicitas: idempotent eventual-consistency (tanpa shared tx) untuk MVP.

## Authorization (ringkas)

- Buat kegiatan khusus / kelola template / instantiate / assign / bulk-assign / finalize: **ketua tim
  kegiatan atau admin**. Assign menolak pegawai non-anggota tim aktif (mirror bulk delegasi).
- Template global (`unitKerjaId=null`/`isSystem`): hanya admin. Template unit: ketua unit ybs.
- Baca notulen / post entri: peserta yang ter-assign di `PeranKegiatan`, atau ketua/admin; post hanya
  saat `status=DRAFT`. Edit/hapus entri: penulis sendiri; kurasi (pin/ringkasan): notulis/ketua/admin.

## Fase (incremental)

- **Fase 0** — Schema+migrasi, entities, repo interface+impl, composition. Tanpa UI.
- **Fase 1 (MVP)** — Template CRUD + seed default; `jenis/templateId` saat create + instantiate roster;
  routes peran + bulk-assign + layar assign peran.
- **Fase 2** — Notulen kolaboratif (use case/route/hook/layar polling + composer + ringkasan + policy).
- **Fase 3** — Auto-export ke Bahan saat finalize (orkestrator + tombol + link bahan).
- **Fase 4 (nanti)** — jenis baru (Supervisi/Pelatihan) cukup tambah seed template; opsi export file.

## Seed (`prisma/seeds/template-kegiatan.ts`, dipanggil dari `prisma/seed.ts`)

4 template `isSystem:true` global (upsert idempotent), tiap item `sortOrder` 10,20,30…, satu item
`isNotulis`:

- RAPAT "Rapat Standar": Pimpinan Rapat, **Notulis**, Pembaca Doa, Penyaji Materi, Peserta.
- APEL "Apel Standar": Pembina Apel, Pemimpin Apel, **Notulis**, Pembaca Doa, Peserta.
- SOSIALISASI "Sosialisasi Standar": Narasumber, Moderator, **Notulis**, Peserta.
- INTERNALISASI "Internalisasi Standar": Fasilitator, **Notulis**, Peserta.

## Verifikasi

- `npm run db:generate` lalu migrasi; `npm run db:seed` → cek 4 template + item muncul.
- **Vitest** (gaya `tests/api/*.test.ts`, panggil use case langsung; perluas `test-helpers.ts` agar
  membuat Kegiatan + Tim ber-`unitKerjaId`):
  - `template-kegiatan.test.ts` — CRUD, item ordering, blokir delete `isSystem`.
  - `peran-kegiatan.test.ts` — instantiate (jumlah+snapshot label/isNotulis+urutan), idempotensi,
    assign, tolak non-anggota, ad-hoc/remove.
  - `notulen.test.ts` — getOrCreate single-row, add saat DRAFT, tolak setelah FINALIZED, authz peserta.
  - `notulen-finalize.test.ts` — finalize buat Bahan (scope UNIT, tag `notulen`, `unitKerjaId` benar),
    link KegiatanBahan, status FINALIZED+bahanId, finalize kedua → conflict, unit null → validation error.
- **Manual**: login ketua → buat kegiatan RAPAT pakai template → assign peran → buka notulen, dua user
  posting entri (cek polling memunculkan entri) → finalize → cek Bahan baru ter-attach & tag `notulen`.
- `npm run type-check` && `npm run lint` && `npm test`.

## Area berisiko

- `unitKerjaId` Tim nullable → finalize wajib error jelas bila null.
- Beban polling notulen (refetch per peserta) → jaga `includeShape` ramping; opsi cursor `updatedAt` nanti.
- Verifikasi path halaman dashboard kegiatan aktual sebelum menambah tab.

## Pertanyaan terbuka (untuk dipikirkan ulang)

- Apakah notulis juga boleh finalize (selain ketua)?
- Perlukah export notulen sebagai file (PDF/markdown) alih-alih teks di `Bahan.deskripsi`?
- Apakah template unit boleh dibuat ketua, atau cukup admin yang kelola semua template?
