# Rencana: Kegiatan Bertemplate (Rapat/Apel/Sosialisasi/Internalisasi) + Notulen Kolaboratif

> Status: **DRAFT / brainstorm** — belum disetujui untuk implementasi. Disimpan untuk ditinjau ulang.
> Tanggal: 2026-06-06 · Branch: `claude/meeting-notes-brainstorm-odxGc`

## Latar Belakang

Ketua tim perlu membuat kegiatan khusus seperti **Rapat / Apel / Sosialisasi / Internalisasi**
(dan ke depan **Supervisi / Pelatihan**, dll). Saat ini modul `kegiatan` hanya CRUD biasa dan tidak
punya konsep "jenis kegiatan" maupun daftar peran/agenda. Mekanisme yang diinginkan mirip
**delegasi tugas** (`SiklusPenugasan` → `Aktivitas` via `/api/v1/aktivitas/bulk`) tetapi
**digerakkan template**: setiap jenis kegiatan punya daftar peran/aktivitas baku, ketua tim tinggal
**assign nama pegawai** ke tiap peran. Pada kegiatan tersebut perlu fitur **catat notulen
kolaboratif** (setiap peserta menyumbang catatan), dan saat difinalkan notulen otomatis menjadi
**Bahan** yang ter-attach ke kegiatan.

### Keputusan desain (dikonfirmasi)

1. **Model**: perluas modul Kegiatan (`jenis` enum) + entitas peran baru. Generik agar jenis kegiatan
   baru (supervisi/pelatihan) bisa ditambah lewat template, **bukan** hardcode rapat saja. Tidak
   memakai `Aktivitas` (terikat lifecycle penilaian kinerja — jangan dicampur).
2. **Template dikelola di DB** (CRUD), bukan konstanta. Seed default untuk 4 jenis awal.
3. **Notulen = kolaboratif berbasis entri** (1 row per kontribusi). Tidak ada infra realtime —
   pakai polling TanStack Query (`refetchInterval`).
4. **Auto-export ke Bahan saat finalisasi** (sebagai **PDF**; markdown ringkas tetap di `Bahan.deskripsi`).

### Default tambahan (implementasi)

Finalize idempotent (tanpa shared transaction); hanya **ketua tim/admin** yang boleh finalize
(**notulis tidak**); **semua template (global + unit) dikelola admin** — ketua hanya memakai; penulis
hanya boleh edit/hapus entri sendiri (saat DRAFT), moderasi-hapus entri peserta lain hanya ketua/admin,
kurasi non-destruktif (pin/reorder/ringkasan) oleh notulis/ketua/admin.

## Pola yang Direuse (jangan bikin baru)

- Konvensi layer end-to-end ikut `Kegiatan`/`Bahan`: entity immutable (`toJSON`), `I<Entity>Repository`
  + DTO/Filter, use case `execute()→{success,...}`, `Prisma<Entity>Repository` (`toDomain`,
  `includeShape`, filter `deletedAt:null`), composition root `resolve<Action>UseCase()`, hook
  `use-<domain>.ts`.
- **Route baru pakai gaya terbaru** sesuai CLAUDE.md: `withErrorMapping` + `AppError`
  (`src/interface-adapters/http/*`, `src/application/errors/*`) + `ok/created/noContent`.
- **Auth**: `getPegawaiIdFromSession` berada di boundary HTTP, admin `PPK/ADMIN_HR`, gate ketua
  `isKetuaTim(prisma, pegawaiId, timId)` berada di `src/application/policies/team-membership.ts`;
  traversal Kegiatan→Proyek→RKKetua→Tim mengikuti `src/application/policies/access-kegiatan-policy.ts`.
- **Export bahan**: reuse `CreateBahanUseCase` (`src/core/use-cases/bahan/CreateBahan.ts`) +
  `PrismaBahanRepository.attachToKegiatan(kegiatanId, {bahanId, catatan, addedById})`. `CreateBahanDTO`
  butuh `unitKerjaId` → resolusi via Kegiatan→Proyek→RKKetua→Tim.unitKerjaId.
- **UX assign peran** meniru `bulk-delegasi-kegiatan-sheet.tsx` + `/api/v1/aktivitas/bulk`
  (`bulkDelegasiSchema`), termasuk guard "pegawai harus anggota tim aktif".
- `invalidatePlanningViews()` dipanggil setelah mutasi (konsisten dengan bulk delegasi).

## Perubahan Prisma (`prisma/schema.prisma`)

Migrasi additif tunggal — aman tanpa backfill (semua kolom baru nullable / berdefault):
`prisma migrate dev --name add_jenis_kegiatan_notulen`.

- **Enum** `JenisKegiatan { UMUM(default) RAPAT APEL SOSIALISASI INTERNALISASI SUPERVISI PELATIHAN }`,
  `NotulenStatus { DRAFT FINALIZED }`.
- **Kegiatan** (perluas): `jenis JenisKegiatan @default(UMUM)`, `templateId String?`, relasi
  `template`, `peran PeranKegiatan[]`, `notulen Notulen?`, index `@@index([jenis, deletedAt])`.
- **TemplateKegiatan**: `jenis`, `name`, `description?`, `unitKerjaId?` (null=global), `isSystem`,
  `isActive`, `sortOrder`, audit+`deletedAt`. `@@unique([jenis, name, unitKerjaId, deletedAt])`.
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

## File per Layer (ringkas)

- **Entities** `src/core/entities/`: `TemplateKegiatan.ts`, `TemplateKegiatanItem.ts`,
  `PeranKegiatan.ts`, `Notulen.ts` (`canAddEntry()`, `markFinalized()`), `NotulenEntry.ts`;
  perluas `Kegiatan.ts` (props `jenis`,`templateId`).
- **Repo interfaces** `src/core/repositories/`: `ITemplateKegiatanRepository` (CRUD + item ops),
  `IPeranKegiatanRepository` (`instantiateFromTemplate`, assign/unassign, ad-hoc, reorder),
  `INotulenRepository` (`getOrCreateByKegiatan`, entries CRUD, `updateStatus`, `setBahan`).
- **Prisma repos** `src/infrastructure/database/repositories/`: `PrismaTemplateKegiatanRepository`,
  `PrismaPeranKegiatanRepository` (instantiate dalam `$transaction`, idempotent jika roster sudah ada),
  `PrismaNotulenRepository` (`getOrCreate` upsert by kegiatanId; include author `{id,namaLengkap,nip}`).
- **Use cases** `src/core/use-cases/`:
  - `template-kegiatan/`: Create/List/Get/Update/Delete (blokir delete `isSystem`),
    Add/Update/Remove item.
  - `kegiatan/`: `InstantiatePeranFromTemplate`, `AssignPeranPegawai`, `UnassignPeranPegawai`,
    `AddAdHocPeran`, `RemovePeran`, `ListPeranByKegiatan`; perluas `CreateKegiatan` (terima
    `jenis`+`templateId`, instantiate roster bila template diberikan).
  - `notulen/`: `GetNotulenByKegiatan`, `AddNotulenEntry`, `UpdateNotulenEntry`, `DeleteNotulenEntry`,
    `UpdateNotulenRingkasan`, **`FinalizeNotulen`** (orkestrator export).
- **Validations** `src/shared/validations/`: `template-kegiatan.validation.ts`,
  `peran-kegiatan.validation.ts` (incl. `bulkAssignPeranSchema`), `notulen.validation.ts`;
  perluas `kegiatan.validation.ts` (`jenis?`,`templateId?`).
- **Composition** `src/application/composition/`: `template-kegiatan.ts`, `notulen.ts`,
  perluas `kegiatan.ts`.
- **Policies** `src/application/policies/`: `access-notulen-policy.ts`
  (`evaluateNotulenParticipantPolicy → {allowed,isKetua,isNotulis,isParticipant,isAdmin}`),
  helper `assertKetuaOfKegiatan(prisma, pegawaiId, kegiatanId)`.
- **API routes** `src/app/api/v1/` (gaya `withErrorMapping`):
  - `template-kegiatan/route.ts`, `[id]/route.ts`, `[id]/items/route.ts`,
    `[id]/items/[itemId]/route.ts`.
  - `kegiatan/[id]/peran/route.ts` (GET list / POST instantiate|ad-hoc), `peran/bulk/route.ts`,
    `peran/[peranId]/route.ts`.
  - `kegiatan/[id]/notulen/route.ts` (GET getOrCreate+entries=endpoint polling / PATCH ringkasan),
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
4. Compile konten notulen: judul jenis+nama, tanggal/lokasi, daftar Peran, Ringkasan, daftar Catatan
   (grup per peran bila ada). Hasilkan **dua bentuk**: (a) **markdown** → `Bahan.deskripsi` (preview &
   searchable); (b) **PDF** via generator server-side (rekomendasi `pdfkit` — tanpa headless browser).
   Tulis buffer PDF ke storage memakai konvensi `/api/v1/upload` (`UPLOAD_DIR`/`./uploads`, nama
   `randomUUID().pdf`); siapkan `filePath`(nama file)+`mimeType:'application/pdf'`+`sizeBytes`.
5. `CreateBahanUseCase.execute({unitKerjaId, judul, deskripsi, filePath, mimeType, sizeBytes,
   scope:'UNIT', tags:['notulen', jenis], createdById})`. PDF diunduh lewat `/api/v1/uploads/[...path]`.
6. `attachToKegiatan(kegiatanId, {bahanId, catatan:'Notulen otomatis', addedById})`.
7. `updateStatus(FINALIZED)` + `setBahan(bahanId)` + `finalizedAt/ById`. Return bahan+notulen.

Atomicitas: idempotent eventual-consistency (tanpa shared tx) untuk MVP.

## Authorization (ringkas)

- **Kelola template (global + unit): admin saja** (`PPK/ADMIN_HR`). Ketua tim tidak membuat/mengubah
  template — hanya memilihnya saat membuat kegiatan.
- Buat kegiatan khusus / instantiate roster / assign / bulk-assign / **finalize**: **ketua tim kegiatan
  atau admin** (notulis **tidak** boleh finalize). Assign menolak pegawai non-anggota tim aktif (mirror
  bulk delegasi).
- Baca notulen / post entri: peserta yang ter-assign di `PeranKegiatan`, atau ketua/admin; post hanya
  saat `status=DRAFT`. **Edit/hapus konten entri: penulisnya sendiri saja** (tak seorang pun mengubah
  kata peserta lain). **Moderasi-hapus** entri peserta lain (off-topic/spam): hanya **ketua/admin**.
  Kurasi non-destruktif (pin/unpin, reorder, ringkasan): notulis/ketua/admin. Setelah `FINALIZED`,
  seluruh entri **read-only**.

## Fase (incremental)

- **Fase 0** — Schema+migrasi, entities, repo interface+impl, composition. Tanpa UI.
- **Fase 1 (MVP)** — Template CRUD + seed default; `jenis/templateId` saat create + instantiate roster;
  routes peran + bulk-assign + layar assign peran.
- **Fase 2** — Notulen kolaboratif (use case/route/hook/layar polling + composer + ringkasan + policy).
- **Fase 3** — Auto-export ke Bahan saat finalize: generator **PDF** (`pdfkit`) + simpan ke storage +
  orkestrator + tombol + link/unduh bahan.
- **Fase 4 (nanti)** — jenis baru (Supervisi/Pelatihan) cukup tambah seed template.

## Seed (`prisma/seeds/template-kegiatan.ts`, dipanggil dari `prisma/seed.ts`)

4 template `isSystem:true` global (upsert idempotent), tiap item `sortOrder` 10,20,30…, satu item
`isNotulis`:

- **RAPAT** "Rapat Standar": Pimpinan Rapat, **Notulis**, Pembaca Doa, Penyaji Materi, Peserta.
- **APEL** "Apel Standar": Pembina Apel, Pemimpin Apel, **Notulis**, Pembaca Doa, Peserta.
- **SOSIALISASI** "Sosialisasi Standar": Narasumber, Moderator, **Notulis**, Peserta.
- **INTERNALISASI** "Internalisasi Standar": Fasilitator, **Notulis**, Peserta.

## Verifikasi

- `npm run db:generate` lalu migrasi; `npm run db:seed` → cek 4 template + item muncul.
- **Vitest** (gaya `tests/api/*.test.ts`, panggil use case langsung; perluas `test-helpers.ts` agar
  membuat Kegiatan + Tim ber-`unitKerjaId`):
  - `template-kegiatan.test.ts` — CRUD, item ordering, blokir delete `isSystem`.
  - `peran-kegiatan.test.ts` — instantiate (jumlah+snapshot label/isNotulis+urutan), idempotensi,
    assign, tolak non-anggota, ad-hoc/remove.
  - `notulen.test.ts` — getOrCreate single-row, add saat DRAFT, tolak setelah FINALIZED, authz peserta.
  - `notulen-finalize.test.ts` — finalize buat Bahan (scope UNIT, tag `notulen`, `unitKerjaId` benar,
    `filePath` PDF + `mimeType:'application/pdf'` + `sizeBytes>0`), link KegiatanBahan, status
    FINALIZED+bahanId, finalize kedua → conflict, unit null → validation error.
- **Manual**: login ketua → buat kegiatan RAPAT pakai template → assign peran → buka notulen, dua user
  posting entri (lihat polling memunculkan entri) → finalize → cek Bahan baru ter-attach di kegiatan &
  tag `notulen`.
- `npm run type-check` && `npm run lint` && `npm test`.

## Area Berisiko

- `unitKerjaId` Tim nullable → finalize wajib error jelas bila null.
- Beban polling notulen (refetch per peserta) → jaga `includeShape` ramping; opsi cursor `updatedAt`
  nanti bila notulen besar.
- Verifikasi path halaman dashboard kegiatan aktual sebelum menambah tab.
- Export PDF butuh dep baru (`pdfkit`) + tulis file ke `UPLOAD_DIR` (sama seperti `/api/v1/upload`);
  pastikan `application/pdf` lolos `UPLOAD_ALLOWED_MIME_TYPES` bila divalidasi ulang, dan file ramping
  (<10MB) untuk notulen besar.

## Keputusan atas Pertanyaan Terbuka (final — 2026-06-11)

1. **Notulis boleh finalize?** → **Tidak.** Hanya ketua tim kegiatan / admin.
2. **Siapa kelola template unit?** → **Admin.** Semua template (global + unit) dikelola admin; ketua
   hanya memilih template saat membuat kegiatan.
3. **Export sebagai file?** → **Ya, PDF.** Finalize menghasilkan PDF (disimpan sebagai `Bahan` file via
   storage `/api/v1/upload`); markdown tetap di `Bahan.deskripsi` sebagai preview/searchable.
4. **Kewenangan kurasi (rekomendasi):**
   - **Konten entri** hanya boleh diedit/dihapus oleh **penulisnya sendiri** saat `status=DRAFT` — tak
     seorang pun (termasuk notulis) mengubah kata peserta lain, demi menjaga atribusi.
   - **Moderasi-hapus** entri peserta lain (off-topic/spam) hanya oleh **ketua/admin** (soft delete).
   - **Kurasi non-destruktif** (pin/unpin, reorder, tulis ringkasan) oleh **notulis/ketua/admin**.
   - Setelah `FINALIZED`, seluruh notulen **read-only**.
