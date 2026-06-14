# Audit Modul Delegasi Tugas — Ketua Tim

## Konteks

Modul delegasi tugas ketua tim sudah berjalan pada happy-path: ketua tim dapat membuat siklus penugasan (mingguan/bulanan), merilis ke anggota, mendelegasikan tugas secara massal, dan menutup siklus dengan carry-over otomatis. Dokumen ini adalah hasil audit menyeluruh atas mekanisme tersebut, mencakup siklus penugasan periodik, delegasi massal via bulk endpoint, otorisasi berlapis, dan automasi cron.

**Tujuan dokumen:**
1. Mendaftar temuan mekanisme yang kurang optimal dan bug nyata beserta file:line referensi.
2. Menyediakan daftar skenario test sebagai backlog untuk memperkuat kepercayaan regresi.

**Cakupan file kunci yang diaudit:**

| Kategori | File |
|---|---|
| Entity | `src/core/entities/SiklusPenugasan.ts` |
| Use cases | `src/core/use-cases/siklus-penugasan/Create*.ts`, `Release*.ts`, `Close*.ts`, `List*.ts`, `OpenCyclesForActiveTims.ts`, `ReleaseDueScheduledCycles.ts`, `CloseDueCyclesForActiveTims.ts` |
| Repository | `src/infrastructure/database/repositories/PrismaSiklusPenugasanRepository.ts`, `PrismaAktivitasRepository.ts` |
| API routes | `src/app/api/v1/siklus-penugasan/**`, `src/app/api/v1/cron/penugasan/**`, `src/app/api/v1/aktivitas/bulk/route.ts` |
| UI komponen | `src/presentation/components/task/siklus-management-card.tsx`, `bulk-delegasi-kegiatan-sheet.tsx`, `delegasi-aktivitas-sheet.tsx` |
| Utilitas | `src/application/policies/access-aktivitas-policy.ts`, `src/application/policies/access-rk-anggota-policy.ts`, `src/application/policies/team-membership.ts` |

---

## BAGIAN 1 — Temuan Mekanisme/Proses Kurang Optimal

### Ringkasan Temuan

| ID | Judul | Severity | File:line | Arah Perbaikan |
|---|---|---|---|---|
| B1 | Auto-release terjadwal selalu gagal (FK violation) | **CRITICAL** | `ReleaseDueScheduledCycles.ts:31`, `PrismaSiklusPenugasanRepository.ts:108`, `prisma/schema.prisma:483` | Buat `releasedById` nullable untuk rilis sistem (null), atau seed Pegawai sistem, atau tambah kolom `releasedBySystem` |
| B2 | Close siklus tidak atomik | **HIGH** | `CloseSiklusPenugasan.ts:23,34`, `PrismaAktivitasRepository.ts:370-391` | Bungkus close + carry-over dalam satu `prisma.$transaction`; ganti loop per-item dengan operasi batch |
| B3 | Delegasi massal tidak idempoten | **MEDIUM** | `src/app/api/v1/aktivitas/bulk/route.ts:309-362` | Idempotency key per `(rkAnggotaId + kegiatanId + name + siklusId)` atau header idempotency; guard double-submit di UI |
| O1 | Status BERJALAN adalah dead-state | **LOW** | `SiklusPenugasan.ts:65`, `PrismaSiklusPenugasanRepository.ts:134` | Putuskan: aktifkan transisi ke BERJALAN, atau hapus dari enum dan query |
| O2 | Tidak ada validasi dueDate aktivitas terhadap rentang siklus | **LOW** | `src/app/api/v1/aktivitas/bulk/route.ts`, `src/app/api/v1/aktivitas/route.ts` | Tambah guard: dueDate harus berada dalam `startDate..endDate` siklus |
| O3 | Cache invalidation React Query terlalu kasar | **INFO** | `src/presentation/hooks/use-siklus-penugasan.ts` | Invalidasi per-`timId` daripada root key `['siklus-penugasan']` |
| O4 | Race "next cycle" pada close mingguan | **MEDIUM** | `CloseDueCyclesForActiveTims.ts:44-80` | Bungkus dalam transaksi + advisory lock; atau gunakan `upsert` untuk pembuatan siklus berikut |
| O5 | Cron tanpa proteksi anti-overlap | **MEDIUM** | `src/app/api/v1/cron/penugasan/*/route.ts` | Pertimbangkan advisory lock Postgres atau distributed lock Redis |
| O6 | UX bulk sheet — kegiatan tampil sebelum siklus dipilih | **INFO** | `bulk-delegasi-kegiatan-sheet.tsx:699-718` | Sembunyikan section kegiatan hingga siklus/mode dipilih; tambah konstrain tinggi daftar siklus |
| O7 | Otorisasi GET list siklus tidak di-scope | **LOW** | `src/app/api/v1/siklus-penugasan/route.ts:21-53` | Konfirmasi apakah disengaja; jika tidak, tambah filter membership server-side |

---

### B1 — Auto-release terjadwal SELALU gagal (FK violation)

**Severity: CRITICAL**

**Mekanisme kegagalan:**

`ReleaseDueScheduledCyclesUseCase.execute()` memanggil `releaseUseCase.execute(siklus.id, 'SYSTEM')` dengan string literal `'SYSTEM'` sebagai `releasedById` (baris 31 di `ReleaseDueScheduledCycles.ts`). Use case `ReleaseSiklusPenugasan` meneruskan nilai ini ke `siklus.release(releasedById)`, yang menghasilkan instance baru dengan `releasedById: 'SYSTEM'`. Saat `this.repo.save(released)` dipanggil, `PrismaSiklusPenugasanRepository.save()` menulis nilai tersebut langsung ke kolom `released_by_id` di baris 108:

```typescript
// PrismaSiklusPenugasanRepository.ts:108
releasedById: j.releasedById,
```

Schema Prisma mendefinisikan kolom ini sebagai foreign key ke tabel `pegawai` (schema.prisma baris 483):

```prisma
releasedBy  Pegawai?  @relation("SiklusReleasedBy", fields: [releasedById], references: [id])
```

PostgreSQL akan melempar `foreign key constraint violation` karena `'SYSTEM'` bukan UUID Pegawai yang valid. Error ini ditangkap di level per-siklus dalam loop (baris 34-36 `ReleaseDueScheduledCycles.ts`), sehingga cron mengembalikan respons `{ released: 0 }` tanpa melempar exception ke atas — **fitur "Jadwalkan rilis" tidak pernah benar-benar merilis siklus, dan gagal secara diam-diam (silent failure)**.

**Arah perbaikan (untuk sesi lain — jangan ubah kode saat ini):**
- Opsi 1 (paling bersih): jadikan kolom `releasedById` nullable untuk rilis sistem (simpan `null` dan tambah kolom boolean `releasedBySystem`).
- Opsi 2: seed satu record Pegawai sistem dengan UUID tetap (misal `SYSTEM_PEGAWAI_ID` di env), gunakan UUID tersebut sebagai `releasedById` pada rilis otomatis.
- Opsi 3: hapus field `releasedById` dari operasi `save()` saat penanda pemanggil adalah sistem.

---

### B2 — Close siklus tidak atomik

**Severity: HIGH**

`CloseSiklusPenugasanUseCase.execute()` melakukan dua operasi terpisah tanpa transaksi:

```typescript
// CloseSiklusPenugasan.ts
const saved = await this.siklusRepo.save(closed);   // baris 23 — status DITUTUP tersimpan
// ... lalu:
carryOverCount = await this.aktivitasRepo.carryOverToSiklus(...);  // baris 34 — carry-over terpisah
```

Jika carry-over gagal (network error, constraint violation, dll.), siklus sudah berubah ke status `DITUTUP` di database tetapi aktivitas belum berpindah ke siklus berikut — state parsial/inkonsisten yang tidak bisa di-rollback secara otomatis.

Di sisi lain, `carryOverToSiklus` di `PrismaAktivitasRepository.ts:370-391` sendiri juga tidak atomik: `updateMany` di baris 371 mengubah `siklusId` semua item, lalu loop `findUnique` + `update` per item (O(n) query) memperbarui `carryOverCount` dan `originalDueDate`. Race condition mungkin terjadi jika ada request lain yang memperbarui aktivitas yang sama di tengah proses.

**Arah perbaikan:**
- Bungkus seluruh operasi close + carry-over dalam satu `prisma.$transaction`.
- Ganti loop per-item dengan operasi batch (`updateMany` dengan conditional expression, atau raw query).

---

### B3 — Delegasi massal tidak idempoten

**Severity: MEDIUM**

Endpoint `POST /api/v1/aktivitas/bulk` tidak memiliki mekanisme idempotency. Transaksi atomik sudah ada untuk menjamin konsistensi dalam satu request, tetapi tidak ada proteksi antar-request yang identik. Double-click pada tombol submit, retry jaringan oleh browser, atau pengiriman ulang akibat timeout dapat menghasilkan aktivitas duplikat dengan nama dan parameter yang sama.

**Arah perbaikan:**
- Tambah idempotency key berbasis hash dari `(rkAnggotaId + kegiatanId + name + siklusId)`, atau dukung header `Idempotency-Key` yang di-cache di Redis dengan TTL singkat.
- Di sisi UI, tambah guard `isSubmitting` state untuk menonaktifkan tombol submit hingga request selesai di `bulk-delegasi-kegiatan-sheet.tsx`.

---

### O1 — Status BERJALAN adalah dead-state

**Severity: LOW**

Enum `StatusSiklus` memiliki nilai `BERJALAN`, dan dua tempat dalam kode menerimanya sebagai kondisi valid:
- `SiklusPenugasan.canClose()` (baris 65): `status === 'DIRILIS' || status === 'BERJALAN'`
- `PrismaSiklusPenugasanRepository.findEndedOpenCycles()` (baris 134): `status: { in: ['DIRILIS', 'BERJALAN'] }`

Namun tidak ada satu pun transisi dalam codebase yang menyetel status ke `BERJALAN`. Nilai ini tidak pernah muncul di database production, sehingga kondisi-kondisi di atas tidak pernah terpicu untuk `BERJALAN`. Ini menciptakan kesan fungsionalitas yang belum diimplementasi dan membingungkan developer yang membaca kode.

**Arah perbaikan:** Putuskan satu dari dua arah: (a) implementasikan transisi DIRILIS → BERJALAN (misalnya dipicu saat siklus melewati `startDate`), atau (b) hapus `BERJALAN` dari enum, entity, dan semua query yang merujuknya.

---

### O2 — Tidak ada validasi dueDate aktivitas terhadap rentang siklus

**Severity: LOW**

Saat membuat aktivitas (baik via bulk maupun single create), tidak ada validasi bahwa `dueDate` aktivitas berada dalam rentang `startDate..endDate` siklus yang dipilih (`siklusId`). Pengguna atau sistem bisa menyimpan aktivitas dengan `dueDate` sebelum siklus dimulai atau setelah siklus berakhir, yang akan mengacaukan tampilan siklus dan laporan progres periodik.

**Arah perbaikan:** Tambah guard di `createAktivitasMany` atau di Zod schema: jika `siklusId` diisi, fetch rentang siklus dan validasi bahwa `dueDate` masuk ke dalam rentang tersebut.

---

### O3 — Cache invalidation React Query terlalu kasar

**Severity: INFO**

Semua mutation siklus (create, release, close, schedule-release) melakukan `queryClient.invalidateQueries({ queryKey: ['siklus-penugasan'] })` — key root yang mencakup semua tim. Akibatnya, setiap mutasi pada satu tim akan menyebabkan refetch data siklus untuk semua tim yang pernah di-query pada sesi tersebut.

**Arah perbaikan:** Invalidasi hanya key yang menyertakan `timId` yang relevan, misalnya `['siklus-penugasan', { timId }]`.

---

### O4 — Race "next cycle" pada close mingguan

**Severity: MEDIUM**

`CloseDueCyclesForActiveTimsUseCase` (baris 44-80) melakukan dua operasi non-atomik dalam sequence:
1. `repo.findOpenByTim(...)` — cek apakah siklus minggu berikut sudah ada.
2. Jika tidak ada: `createUseCase.execute(...)` — buat siklus baru.
3. `closeUseCase.execute(siklus.id, ...)` — tutup siklus saat ini (yang kemudian juga memanggil `findNextSiklus` untuk carry-over).

Jika dua run cron paralel terjadi (misalnya scheduler gagal menjamin single-run dan meluncurkan dua instance), keduanya bisa melewati pengecekan `findOpenByTim` sebelum salah satu berhasil membuat siklus baru, mengakibatkan duplikasi siklus atau carry-over yang tidak konsisten.

**Arah perbaikan:** Bungkus sequence cek-buat dalam `prisma.$transaction` dengan isolation level `SERIALIZABLE`, atau gunakan advisory lock Postgres sebelum loop.

---

### O5 — Cron tanpa proteksi anti-overlap

**Severity: MEDIUM**

Ketiga endpoint cron (`open-cycles`, `release-scheduled`, `close-cycles`) hanya diproteksi dengan header `x-cron-secret` — tidak ada mekanisme untuk mencegah dua run cron berjalan bersamaan. Jika scheduler eksternal meluncurkan run berikutnya sebelum run sebelumnya selesai (karena timeout, restart, dll.), proses yang berjalan paralel dapat menimbulkan race condition yang diuraikan di B2 dan O4.

**Arah perbaikan:** Pertimbangkan penggunaan advisory lock Postgres (`pg_try_advisory_lock`) di awal setiap cron handler, atau distributed lock via Redis dengan TTL yang masuk akal (misalnya 5 menit per job).

---

### O6 — UX bulk sheet — kegiatan selalu tampil sebelum siklus dipilih

**Severity: INFO**

Di `bulk-delegasi-kegiatan-sheet.tsx` (baris 699-718), section "Pilih Kegiatan" selalu dirender meskipun pengguna belum memilih siklus atau mode penugasan. Ini bisa membuat pengguna mengira bahwa pilihan kegiatan tidak bergantung pada siklus, padahal secara bisnis kegiatan diasosiasikan dengan siklus tertentu. Selain itu, daftar siklus yang panjang hanya dibatasi oleh `overflow-y-auto` dari komponen `FormSheet`, sehingga pada daftar besar daftar siklus bisa terpotong tanpa height constraint yang eksplisit.

**Arah perbaikan:** Kondisikan tampilan section kegiatan hanya setelah siklus/mode dipilih. Tambah `max-h` dan `overflow-y-auto` eksplisit pada kontainer daftar siklus.

---

### O7 — Otorisasi GET list siklus tidak di-scope

**Severity: LOW**

Endpoint `GET /api/v1/siklus-penugasan` (`siklus-penugasan/route.ts:21-53`) hanya memvalidasi keberadaan sesi — tidak ada pengecekan apakah pemanggil adalah anggota tim yang di-query via parameter `timId`. Artinya, pengguna yang sudah login dapat membaca siklus tim mana pun cukup dengan mengetahui `timId`-nya.

**Arah perbaikan:** Konfirmasi apakah desain ini disengaja (misal untuk keperluan admin/PPK). Jika tidak, tambah filter server-side yang memvalidasi bahwa `pegawaiId` dari sesi adalah anggota tim yang diminta.

---

## BAGIAN 2 — Daftar Skenario Test

**Catatan pola:** Ikuti `tests/integration/api/penugasan-routes-http.test.ts` (real Postgres, helper `createTestHierarchy()`, `sessionFor()`, `cleanupTestData()`) untuk integration test. Unit test entity murni cukup Vitest tanpa DB. Skenario regresi bug ditandai dengan label **(Regresi B1)**, **(Regresi B2)**, atau **(Regresi B3)**.

---

### A. Entity SiklusPenugasan (unit, tanpa DB)

1. Construct gagal bila `timId` kosong — `throw 'Tim ID wajib diisi'`.
2. Construct gagal bila `endDate < startDate` — `throw 'Tanggal akhir siklus harus setelah tanggal mulai'`.
3. `canRelease()` mengembalikan `true` hanya saat status `DRAFT`.
4. `release(releasedById)` dari status `DRAFT` menghasilkan instance baru dengan status `DIRILIS`, `releasedAt` terisi, `releasedById` terisi, dan `scheduledReleaseAt` menjadi `null`.
5. `release()` dari status `DIRILIS` atau `DITUTUP` melempar error `'Siklus tidak dapat dirilis pada status ini'`.
6. `scheduleRelease(at)` menyetel `scheduledReleaseAt`; melempar bila status bukan `DRAFT`; melempar bila `at <= now`.
7. `canClose()` mengembalikan `true` untuk status `DIRILIS` dan `BERJALAN`; mengembalikan `false` untuk `DRAFT` dan `DITUTUP`.
8. `close(catatan)` menghasilkan instance baru dengan status `DITUTUP` dan `catatanPenutupan` tersimpan; melempar bila status tidak bisa ditutup.
9. Immutability: setiap method (`release`, `close`, `scheduleRelease`) mengembalikan instance baru — instance asli tidak berubah.

---

### B. Create Siklus (POST /siklus-penugasan)

10. Ketua tim membuat siklus `MINGGUAN` dengan payload valid → HTTP 201, body memiliki `status: 'DRAFT'`.
11. Ketua tim membuat siklus `BULANAN` dengan payload valid → HTTP 201.
12. Non-ketua (anggota biasa tim) mencoba membuat siklus → HTTP 403.
13. Request tanpa sesi (tidak ada token auth) → HTTP 401.
14. Membuat siklus kedua dengan `timId`, `jenis`, dan `startDate` identik saat siklus pertama masih `DRAFT` → ditolak dengan pesan "sudah ada".
15. Membuat siklus baru dengan periode sama diperbolehkan bila siklus sebelumnya sudah berstatus `DITUTUP` (unique constraint mengandung `deletedAt`).
16. Payload dengan `jenis` tidak valid, `endDate < startDate`, atau `timId` bukan UUID → HTTP 400 dengan detail error Zod.

---

### C. Release / Schedule (/[id]/release, /[id]/schedule-release)

17. Ketua tim merilis siklus berstatus `DRAFT` → siklus menjadi `DIRILIS`, field `releasedById` tersimpan dengan UUID pegawai ketua (bukan literal `'SYSTEM'`).
18. Merilis siklus yang sudah berstatus `DIRILIS` → error idempoten atau ditolak; tidak terjadi duplikasi state.
19. Non-ketua mencoba merilis siklus timnya → HTTP 403.
20. Ketua menjadwalkan rilis dengan waktu masa depan → `scheduledReleaseAt` tersimpan, status tetap `DRAFT`.
21. Menjadwalkan rilis dengan waktu lampau (sudah lewat) → HTTP 400.
22. Menjadwalkan rilis pada siklus berstatus non-`DRAFT` → HTTP 400.
23. Rilis manual setelah `scheduleRelease` diset → `scheduledReleaseAt` menjadi `null` setelah rilis berhasil.

---

### D. Close + Carry-over (/[id]/close)

24. Menutup siklus `DIRILIS` yang tidak memiliki aktivitas incomplete → status menjadi `DITUTUP`, `carryOverCount: 0`.
25. Menutup siklus `DIRILIS` yang memiliki aktivitas incomplete dan ada siklus berikut yang valid → aktivitas berpindah ke siklus berikut, statusnya di-reset ke `TODO`, `carryOverCount` bertambah, `originalDueDate` terisi.
26. Menutup siklus `DIRILIS` yang memiliki aktivitas incomplete tetapi tidak ada siklus berikut → siklus ditutup tanpa carry-over, `incompleteCount > 0`.
27. Aktivitas berstatus `DONE` tidak ikut carry-over saat siklus ditutup.
28. Non-ketua mencoba menutup siklus → HTTP 403.
29. Menutup siklus berstatus `DRAFT` atau `DITUTUP` → ditolak.
30. **(Regresi B2)** Bila operasi carry-over gagal di tengah proses, siklus tidak boleh tertinggal dalam status `DITUTUP` tanpa carry-over — seluruh operasi harus di-rollback.

---

### E. Cron penugasan (/cron/penugasan/*, header x-cron-secret)

31. `POST /cron/penugasan/open-cycles?jenis=MINGGUAN` dengan secret valid → membuat siklus `DRAFT` untuk setiap tim aktif yang belum memiliki siklus minggu ini; idempoten saat dijalankan ulang.
32. `POST /cron/penugasan/open-cycles?jenis=BULANAN` → analog untuk siklus bulanan.
33. Siklus yang dibuat oleh `open-cycles` memiliki `releaseDeadline` yang benar: `startDate + 1 hari` (pukul 10:00) untuk mingguan; `startDate + 3 hari` (pukul 10:00) untuk bulanan.
34. Request tanpa header `x-cron-secret` atau dengan secret salah → HTTP 403.
35. **(Regresi B1)** `POST /cron/penugasan/release-scheduled` benar-benar merilis siklus `DRAFT` yang `scheduledReleaseAt <= now` tanpa FK error; response memiliki `released > 0` dan nilai `releasedById` di database adalah `null` atau UUID Pegawai sistem yang valid — bukan string `'SYSTEM'`.
36. `release-scheduled` idempoten: run kedua tidak merilis ulang siklus yang sudah berstatus `DIRILIS`.
37. `POST /cron/penugasan/close-cycles` menutup siklus berstatus `DIRILIS`/`BERJALAN` yang `endDate < today`.
38. `close-cycles` untuk siklus `MINGGUAN` hanya membuat siklus minggu berikut bila Minggu pertama minggu baru masih dalam bulan yang sama; tidak membuat siklus lintas bulan.
39. `close-cycles?jenis=MINGGUAN` hanya memproses siklus jenis `MINGGUAN`; siklus `BULANAN` tidak tersentuh.

---

### F. Delegasi massal (POST /aktivitas/bulk)

40. Ketua tim mendelegasikan beberapa tugas ke satu `rkAnggotaId` yang sudah ada → semua aktivitas dibuat, field `origin` bernilai `TOP_DOWN`, HTTP 201.
41. Ketua tim mendelegasikan via `pegawaiId` (tanpa `rkAnggotaId`) → sistem auto-create RK Anggota baru, lalu membuat aktivitas di dalamnya.
42. Auto-create RK: pegawai target sudah memiliki tepat satu RK aktif di proyek → RK yang ada dipakai ulang, tidak membuat RK baru.
43. Auto-create RK: pegawai target memiliki lebih dari satu RK aktif di proyek → HTTP 409 konflik.
44. Delegasi via `pegawaiId` tanpa mengisi `kegiatanId` → HTTP 400 (`kegiatanId` wajib untuk jalur `pegawaiId`).
45. Pegawai target bukan anggota aktif tim yang mengelola kegiatan → HTTP 403.
46. Non-ketua (anggota biasa) mencoba mendelegasikan ke RK Anggota milik orang lain → HTTP 403.
47. Anggota biasa mendelegasikan ke RK Anggota miliknya sendiri → sukses (HTTP 201).
48. Pengguna dengan role `PPK` atau `ADMIN_HR` dapat mendelegasikan lintas tim tanpa error otorisasi.
49. Payload dengan `tasks` kosong (0 item) → HTTP 400; payload dengan 201 item → HTTP 400 (melampaui batas 200); payload dengan tepat 200 item → sukses.
50. Atomik: satu task dalam batch yang mengandung field tidak valid menyebabkan seluruh batch rollback — tidak ada aktivitas yang tersimpan.
51. `siklusId` ikut tersimpan pada setiap aktivitas yang dibuat saat mode "dalam siklus" digunakan.
52. `kegiatanId` yang berada di proyek berbeda dari proyek RK Anggota target → HTTP 400 (`cross-proyek`).
53. **(Regresi B3)** Submit batch identik dua kali berturut-turut tidak menghasilkan aktivitas duplikat (setelah mekanisme idempotency diimplementasi).

---

### G. Otorisasi & policy (unit, mock Prisma)

54. `evaluateAktivitasAccessPolicy`: owner aktivitas diberi akses; ketua tim diberi akses; pegawai di luar tim ditolak; admin (`PPK`/`ADMIN_HR`) selalu diizinkan tanpa query lebih lanjut.
55. `evaluateRKAnggotaAccessPolicy` (atau `evaluateCreateAktivitasAccess`): owner RK diizinkan; ketua tim diizinkan; RK yang tidak ditemukan mengembalikan `allowed: false` dengan alasan yang sesuai (bukan throw); admin bypass.
56. `isKetuaTim`: mengembalikan `true` untuk pegawai yang terdaftar sebagai `isKetua: true` di `AnggotaTim`; mengembalikan `false` untuk anggota biasa dan pegawai yang bukan anggota tim.

---

### H. UI / hooks (opsional, Vitest + RTL atau Playwright)

57. Halaman delegasi tugas hanya merender kartu/panel untuk tim di mana user adalah ketua; pengguna non-ketua melihat empty state yang sesuai.
58. `siklus-management-card` menampilkan seluruh daftar siklus saat jumlahnya banyak (scrollable); tombol aksi (Rilis, Tutup, Jadwalkan) hanya tampil sesuai status siklus yang relevan.
59. Bulk sheet: saat estimasi total task melebihi 200, peringatan ditampilkan dan tombol submit dinonaktifkan.
60. Invalidasi cache: setelah operasi create, release, atau close siklus berhasil, hook React Query secara otomatis melakukan refetch daftar siklus untuk tim yang bersangkutan.
