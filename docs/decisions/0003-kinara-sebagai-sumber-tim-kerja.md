# ADR 0003: Kinara sebagai sumber tim kerja

Date: 2026-11-16
Status: Accepted

---

## Context

`AnggotaTim` (keanggotaan tim) sebelumnya hanya punya `deletedAt`: menambah
anggota membuat satu baris, mengeluarkan anggota meng-soft-delete baris itu
tanpa jejak kapan anggota masuk atau keluar. Issue #51 (turunan epic #49,
"Tambah dan keluarkan anggota mencatat periode") meminta Kinara menjadi
*sumber kebenaran tim kerja* yang bisa menjawab "siapa anggota tim X pada
tanggal Y", bukan hanya "siapa anggota tim X sekarang" — kebutuhan ini datang
dari integrasi KIPAPP (`Tim.kipappTimId`) yang perlu tahu riwayat, dan dari
tiket lanjutan yang akan memakai kolom status lapangan per keanggotaan.

Constraint yang mengikat desain:

- Soft delete adalah invariant AGENTS.md: setiap query aktif memfilter
  `deletedAt: null`, dan ini sudah dipakai di sembilan lokasi lain
  (`access-tim-policy.ts`, `team-membership.ts`, dashboard, dll.) — desain
  baru tidak boleh memaksa perubahan di semua lokasi itu.
- Partial unique index `anggota_tim_tim_id_pegawai_id_active_key`
  (`WHERE deleted_at IS NULL`, migration `20260718120000`) sudah menjaga
  "satu keanggotaan aktif per tim+pegawai" dan harus tetap valid.
- PR #75 (issue #50) baru menyatukan semua tulisan `AnggotaTim` ke satu pintu,
  `src/application/services/team-membership-writer.ts` — desain baru harus
  lewat pintu itu, bukan membuka jalur tulis kedua.
- Acceptance criteria issue #51 secara literal menuntut database menolak
  baris yang **hanya** salah satu dari (tanggal selesai, soft-delete) terisi
  — "satu dari dua" adalah kondisi yang ditolak, bukan diterima.

---

## Decision

**1. Kolom baru di `AnggotaTim`** (migration
`20261116130000_anggota_tim_riwayat_periode`):

| Kolom (DB) | Field (model) | Tipe | Keterangan |
|---|---|---|---|
| `tanggal_mulai` | `tanggalMulai` | `DATE` NOT NULL | Tanggal kalender "hari ini" pada zona waktu `UnitKerja` pemilik tim, saat keanggotaan dibuat. |
| `tanggal_selesai` | `tanggalSelesai` | `DATE` NULL | Terisi hanya saat keanggotaan berakhir, **bersamaan** dengan `deleted_at`. |
| `sumber` | `sumber` | enum `SumberKeanggotaanTim` (`MANUAL`\|`KIPAPP`) NOT NULL, default `MANUAL` | Asal baris: input manual, atau impor KIPAPP `tim_matriks`. |
| `status` | `status` | enum `StatusKeanggotaanTim` (`SESUAI`) NOT NULL, default `SESUAI` | Status lapangan — hanya `SESUAI` dipakai saat ini; nilai lain menyusul tiket lanjutan (issue #51 menyebutnya "belum dipakai tiket ini"). |
| `catatan` | `catatan` | `TEXT` NULL | Belum dipakai tiket ini. |

**2. Mengeluarkan anggota mengisi `tanggalSelesai` DAN `deletedAt`
BERSAMAAN**, dalam satu `UPDATE` atomik di `removeTeamMembership()`. Ini
bukan dua mekanisme paralel ("riwayat" vs "soft delete") — `tanggalSelesai`
adalah metadata riwayat yang menumpang pada soft delete yang sudah ada.
Konsekuensinya penting: **konvensi filter `deletedAt: null` yang sudah
dipakai di seluruh policy akses tetap berlaku tanpa perubahan apa pun** —
keanggotaan yang berakhir langsung berhenti memberi akses lewat mekanisme
yang sudah ada, bukan mekanisme baru yang harus ditambahkan di setiap
pemanggil.

**3. CHECK constraint** menolak persis kondisi yang disebut acceptance
criteria — "satu dari dua terisi" adalah keadaan ditolak:

```sql
ALTER TABLE "anggota_tim"
  ADD CONSTRAINT "anggota_tim_tanggal_selesai_deleted_at_together"
  CHECK (("tanggal_selesai" IS NULL) = ("deleted_at" IS NULL));
```

Diperkuat juga di entity domain (`AnggotaTim.validate()`) sebagai pertahanan
lapis kedua, bukan pengganti constraint database.

**4. Backfill migrasi** untuk baris yang sudah ada sebelum migrasi:
- `tanggalMulai` = tanggal dari `createdAt` baris itu.
- `sumber` = `KIPAPP` bila `Tim.kipappTimId` (tim pemiliknya) terisi,
  selain itu `MANUAL`.
- Baris yang sudah soft-deleted sebelum migrasi mendapat `tanggalSelesai`
  dari tanggal `deletedAt`-nya, supaya langsung memenuhi CHECK constraint
  begitu constraint itu ditambahkan di langkah berikutnya migrasi yang sama.

**5. "Hari ini" dihitung dari zona waktu `UnitKerja` pemilik tim** (
`src/shared/utils/timezone.ts`, `todayInTimezone()`), dilakukan di dalam
`team-membership-writer.ts` sendiri (bukan tanggung jawab pemanggil) supaya
satu pintu tulis selalu konsisten. Tim tanpa `unitKerjaId`, atau unit tanpa
`timezone`, memakai `DEFAULT_UNIT_KERJA_TIMEZONE` (`Asia/Makassar`).

**6. Default `UnitKerja.timezone` dikoreksi dari `Asia/Jakarta` (WIB,
UTC+7) menjadi `Asia/Makassar` (WITA, UTC+8)**. Kinara dioperasikan untuk
BPS Provinsi Kalimantan Utara; provinsi ini memakai WITA (dipisah dari
Kalimantan Timur tahun 2013, yang sudah memakai WITA sejak 1988), bukan WIB.
Hanya `DEFAULT` kolom yang diubah — baris `UnitKerja` yang sudah ada dan
memang diisi eksplisit tidak disentuh migrasi, karena tidak bisa dibedakan
dari baris yang kebetulan mewarisi default lama tanpa data nyata untuk
direkonsiliasi.

**7. Rejoin membuat baris baru**, bukan "un-delete" baris lama. Ini sudah
jadi perilaku `AddAnggotaTimUseCase` sebelum ADR ini (membuat baris baru
lewat `create()` bila baris lama sudah soft-deleted) — ADR ini tidak
mengubahnya, hanya memastikan baris baru itu juga benar secara riwayat
(`tanggalMulai` baru, `sumber` sesuai jalur pemanggil).

**8. Partial unique index tidak diubah.** Karena keanggotaan yang berakhir
selalu mengisi `deletedAt` (langkah 2), index parsial
`WHERE deleted_at IS NULL` yang sudah ada tetap benar menjaga "satu
keanggotaan aktif per tim+pegawai" tanpa perubahan definisi.

**9. Entity `AnggotaTim` mendapat method `end(tanggalSelesai: Date)`**
yang mengembalikan instance baru dengan `tanggalSelesai` dan `deletedAt`
terisi bersamaan (immutable, konsisten dengan `softDelete()` yang sudah
ada). Entity tidak menghitung `tanggalSelesai` sendiri (core tidak boleh
mengakses database/zona waktu unit kerja) — pemanggil menghitungnya dan
mengoper sebagai parameter.

---

## Consequences

Easier:

- Query "siapa anggota tim X pada tanggal Y" sekarang mungkin:
  `tanggalMulai <= Y AND (tanggalSelesai IS NULL OR tanggalSelesai >= Y)`.
- Semua policy akses berbasis `deletedAt: null` tetap benar tanpa satu pun
  diubah — risiko regresi akses ditekan ke titik tulis tunggal
  (`team-membership-writer.ts`), bukan tersebar ke setiap pemanggil.
- Backfill dan constraint menjaga data lama dan baru konsisten lewat
  mekanisme yang sama (CHECK di level database, bukan hanya aplikasi).

Harder:

- `tanggalSelesai` dan `deletedAt` sekarang digandakan secara sengaja
  (nilai berbeda — satu `DATE` kalender, satu `TIMESTAMP` presisi penuh —
  tapi non-null-nya harus selalu sinkron). Pengembang baru perlu tahu
  keduanya diisi lewat satu jalur (`removeTeamMembership()`), tidak boleh
  mengisi salah satu secara manual.
- Kolom `status`/`catatan` belum dipakai — menambah permukaan skema yang
  terlihat "mati" sampai tiket lanjutan memakainya.
- Enum `StatusKeanggotaanTim` hanya berisi `SESUAI` saat ini; menambah nilai
  lain butuh migrasi `ALTER TYPE ... ADD VALUE` terpisah (Postgres tidak
  mengizinkan menambah nilai enum di transaksi yang sama dengan penggunaan
  pertamanya).
