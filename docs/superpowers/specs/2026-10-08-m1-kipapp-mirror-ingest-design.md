# M1 — Mirror & Ingest Graf KIPAPP (Jalur Inti)

Status: Draft desain direvisi setelah review · Tanggal: 2026-10-08 · Milestone: **M1** dari peta M1–M5

Revisi ini menindaklanjuti [tujuh temuan review](2026-10-08-m1-kipapp-mirror-ingest-review.md).
Kontrak di §4–§7 adalah target implementasi; keadaan source saat review dicatat di §3.

## 1. Konteks & Tujuan

Kinara diposisikan sebagai **plugin operasional** untuk KIPAPP (aplikasi SKP resmi
BPS). KIPAPP tetap **sumber kebenaran resmi** dan menang saat konflik. Pegawai
mencatat pekerjaan di Kinara (UX lebih nyaman, ada Kegiatan+bahan, monitoring,
laporan bulanan), lalu — di milestone berikutnya — data didorong ke KIPAPP sebagai
pelaksanaan.

Agar aktivitas Kinara bisa ditautkan ke Rencana Kinerja (RK) yang benar dan kelak
disinkronkan, Kinara perlu **mirror graf organisasi & kinerja KIPAPP** di dalam
basis datanya sendiri. **M1 membangun mirror itu untuk jalur inti berbasis tim.**

**M1 berhasil bila:** PPK/ADMIN_HR dapat mengimpor data KIPAPP (via tempel
JSON) sehingga di Kinara tersedia graf lengkap **Wilayah → UnitKerja → Pegawai →
Tim (+ roster & ketua) → RK Ketua → Proyek → RK Anggota per pegawai**, berkunci ID
KIPAPP, idempoten, dan **selalu tersegarkan** saat impor ulang (last-sync-wins)
untuk entri yang lolos validasi. Pegawai harus sudah tersedia dari Menara.
Payload dapat berupa hasil filter; ketidakhadiran baris bukan instruksi penghapusan.

### Posisi dalam peta M1–M5
- **M1 Mirror & Ingest** (dokumen ini) — fondasi, read-model graf KIPAPP.
- M2 Aktivitas ringan — `Aktivitas` boleh tanpa tautan RK; tautan opsional, tanpa cascade-delete.
- M3 Rekonsiliasi — menyambung aktivitas menggantung → RK/proyek terkini (nilai tambah utama).
- M4 Laporan + gate review — ketua tim / atasan langsung.
- M5 Dorong ke KIPAPP — ekstensi Chrome + sinkron pelaksanaan (butuh izin governance).

## 2. Keputusan Desain

1. **Katalog diimpor dari KIPAPP** (bukan entri manual). Kinara = mirror; KIPAPP = sumber.
2. **Pendekatan 1 — pakai ulang tabel yang sudah ada**, perkaya kolom bila perlu.
   Mirror hidup di tabel Kinara (`Tim`, `RKKetua`, `Proyek`, `RKAnggota`, dst.),
   berkunci kolom `kipapp*Id` yang sudah ada. Constraint `kipappAnggotaId`
   diubah agar mendukung beberapa RK untuk satu keanggotaan proyek (§4.3).
3. **Aturan konflik = last-sync-wins.** Impor ulang **menyegarkan** baris KIPAPP
   yang sudah ada (create-else-**update**), bukan skip.
4. **Cakupan M1 = jalur inti berbasis tim saja.** Ditunda (bukan dibuang):
   - RK **Tambahan** (teamless) — menabrak rantai FK wajib; diselesaikan bersama rekonsiliasi.
   - Lapis **Renstra** (tujuan→sasaran→indikator) dan **IKI** — di luar jalur aktivitas→pelaksanaan.
   - Layer **SKP triwulanan** (`skp/rk`, `rkid` per triwulan) — rkid diresolusi saat kirim (M5).
5. **Membangun di atas pipeline impor KIPAPP yang sudah ada**, bukan bikin baru.
6. **Identitas RK = `rkproyekid`.** `rktimid` nullable dan disimpan dalam raw
   payload sebagai referensi sumber; tidak menjadi fallback identitas.
7. **Dedup payload sukses memakai ulang rekaman ingest; state tetap diperiksa.**
   Hash historis tidak boleh menyebabkan impor terbaru diabaikan (§4.4).

## 3. Keadaan Saat Ini (yang sudah terbangun)

Pipeline impor KIPAPP sudah hidup dengan perilaku berikut:

- **Skema:** `KipappImportBatch` (source, scope, status OK/PARTIAL/ERROR, counter
  `inserted/updated/skipped/failed`, `errorDetails`) + `KipappRawPayload` (scope,
  `externalKey`, `payload` JSON, `payloadHash` untuk dedup, `processStatus`).
- **Service:** `src/application/services/kipapp/kipapp-import-service.ts` (~19KB) +
  `kipapp-hash.ts`. Helper: `ensurePeriode`, `ensureWilayahAndUnitKerja` (by
  `kodeBps`), `ensurePegawai` (by `kipappPegawaiId` → fallback `nip`),
  `transformTimMatriks` (Tim + `AnggotaTim` roster + flag `isketua` + **IKU stub** +
  `RKKetua`), `ensureTimFromProyekEntry`.
- **Validasi:** `src/shared/validations/kipapp.validation.ts` —
  `KipappScopeEnum = ['tim_matriks', 'proyek']`.
- **Rute:** `src/app/api/v1/integrations/kipapp/{import, batches, raw-payloads/[id]/reprocess}`.
  Hanya **PPK/ADMIN_HR**. Dedup via hash payload. Mendukung reprocess.
  Saat ini dedup langsung mengembalikan hasil lama bila hash pernah OK; M1
  menggantinya dengan kontrak §4.4.
- **Scope `proyek`** membuat `ProyekPIC` + `RKAnggota` (kode `RKA-{proyekid}-{pegawaiid}`)
  + `AnggotaRKAnggota` (mengisi `kipappAnggotaId`).
- **`RKKetua.ikuId`** (wajib) dipenuhi dengan **IKU stub** (`findFirst ?? create`) —
  pola "stub", **bukan** melonggarkan FK. M1 melanjutkan pola ini.
- **Batas kegagalan saat ini:** schema mem-parse seluruh array sebelum loop,
  write belum memakai transaksi per entri, dan exception ditangkap di tingkat
  batch. PARTIAL baru muncul pada jalur tertentu seperti proyek tanpa tim.
  Isolasi validasi, rollback, dan pelaporan per entri adalah delta M1 (§5).

Semua tabel jalur inti sudah punya kolom anchor `kipapp*Id` unik:
`Wilayah.kipappWilayahId`, `UnitKerja.kipappUnitKerjaId`, `Jabatan.kipappJabatanId`,
`Pegawai.kipappPegawaiId`, `PeriodeKinerja.kipappPeriodeId`, `Tim.kipappTimId`,
`RKKetua.kipappRkKetuaId`, `Proyek.kipappProyekId`,
`IKU.kipappRkKetuaId`, `AnggotaRKAnggota.kipappRkId` + `kipappAnggotaId`. (`RKAnggota` sendiri tak punya
kolom kipapp; identitas KIPAPP ada di `AnggotaRKAnggota`.)
Unique index ID KIPAPP saat ini berlaku juga pada baris soft-deleted; partial
unique index untuk kunci bisnis tidak menggantikan index tersebut.

## 4. Delta M1 (yang dibangun dokumen ini)

### 4.1 Aturan konflik → last-sync-wins

Ubah entitas asal-KIPAPP yang kini "create-else-**skip**" menjadi "create-else-**update**":
`IKU` (stub), `RKKetua`, `RKAnggota` (dan pembaruan yang relevan di `Tim`/`Proyek`).

- **Identitas dan kepemilikan ditentukan per entitas**, bukan dari pola kode.

| Entitas | Bukti kepemilikan / aturan pengaitan |
|---|---|
| `Tim`, `IKU` stub, `RKKetua`, `Proyek` | ID KIPAPP yang sesuai pada baris tersebut; kode deterministik hanya kode tampilan |
| `RKAnggota` | Association aktif `AnggotaRKAnggota` dengan `kipappRkId` yang cocok; induk RK dan Pegawai juga aktif |
| RK hasil importer lama | Association dengan `kipappAnggotaId`, induk Proyek ber-ID KIPAPP, serta kode lama yang cocok; tunduk pada §4.5 |
| `Pegawai` | Cari ID KIPAPP dahulu; fallback NIP Menara 18 digit hanya boleh menautkan Pegawai aktif yang ID KIPAPP-nya null atau sama |
| `AnggotaTim`, `ProyekPIC` | Keanggotaan pada Tim/Proyek milik ingest dan Pegawai yang berhasil diresolusi; field sumber hanya flag `isKetua`/`isPrimary` |
| `Wilayah`, `UnitKerja`, `PeriodeKinerja` | Resolusi ID KIPAPP atau crosswalk `kodeBps`/kode unit/tahun yang tidak ambigu; pengaitan ID kosong merupakan pengecualian eksplisit, bukan pengambilalihan semua kolom |

- RK lokal tanpa association KIPAPP tidak boleh diambil alih, termasuk bila
  kodenya menyerupai `RKA-KIPAPP-*`. Collision kode atau ID yang mengarah ke
  Pegawai berbeda menggagalkan entri dengan detail konflik. Association
  soft-deleted diperiksa sebagai tombstone sesuai §4.6, bukan bukti kepemilikan aktif.
- Fallback Pegawai mempertahankan batas field helper existing: ID KIPAPP,
  `jabatanId`, `gelarDepan`, dan `gelarBelakang` bila tersedia. Tidak membuat
  Pegawai dan tidak menimpa NIP, role, atasan, atau identitas utama dari Menara.
  Crosswalk organisasi/periode tidak boleh menimpa ID KIPAPP berbeda; nilai
  fallback bukan alasan mengganti nama, hierarki, atau status baris lokal.
- Field yang disegarkan: `Tim.name/kipappLevel`, nama IKU stub dan RK Ketua,
  `Proyek.name`, `RKAnggota.name ← rencanakinerja`, serta flag keanggotaan
  yang hadir pada payload. Nama tetap mengikuti batas panjang schema.
  Nama fallback seperti `Tim {id}` tidak menimpa nama sumber yang sudah ada.
  Field opsional yang tidak dikirim dipertahankan; null harus diizinkan schema
  field tersebut sebelum dapat dipakai untuk mengosongkan nilai.
- FK hierarki dan Pegawai harus cocok dengan identitas yang sudah tertaut.
  Perubahan induk pada identitas existing dilaporkan sebagai konflik untuk
  resolusi eksplisit; M1 tidak memindahkan aktivitas atau hak akses diam-diam.
  `status`, `description`, `sortOrder`, `target` lokal, dan catatan operasional
  tidak direset ketika menyegarkan baris existing.
- Counter entitas: berubah → `updated`; identik → `skipped`; baru → `inserted`.
  Hitung hasil akhir sekali per baris dalam satu transaksi entri; write yang
  rollback tidak masuk counter. `failed` menghitung entri gagal, bukan jumlah SQL.
- Keanggotaan yang tidak hadir pada payload tetap dipertahankan. Penghapusan
  roster memerlukan kontrak snapshot lengkap di luar M1. Aturan satu PIC utama
  existing tetap dijaga dalam transaksi yang sama.

### 4.2 Scope baru `rk_proyek` (mengisi `kipappRkId`, otoritatif untuk RKAnggota)
Sumber: endpoint KIPAPP **`GET /api/v1/rk/proyek`** — lebih kaya dari `/proyek`,
memuat RK **per pegawai** dengan `rkproyekid`, `rktimid`, `anggotaid`, `pegawaiid`,
`proyekid`, `rkketuaid`, `timkerjaid`, `timkerjaidlevel2`, `rencanakinerja`, `isused`.

**Bukti capture lokal:** response `/rk/proyek` pertama dalam
`docs/resources/kipapp-menyeluruh` memuat 52 `rkproyekid` unik dan hanya 33
`anggotaid`. Response level 2 memuat tujuh `rkproyekid` unik dengan seluruh
`rktimid = null`, tetapi Tim, RK Ketua, dan Proyek terisi. Tiga identitas yang
muncul ulang pada response berfilter memiliki relasi yang sama. Capture ini
mendukung keputusan identitas ingest; tidak membuktikan kestabilan API upstream
untuk semua periode mendatang.

- **Satu `RKAnggota` per `rkproyekid`.**
  `AnggotaRKAnggota.kipappRkId ← String(rkproyekid)`;
  kode RK baru `RKA-KIPAPP-{rkproyekid}`. Nilai ID wajib non-null dan tidak kosong.
  Tidak ada fallback ke `rktimid`, `anggotaid`, atau pasangan Proyek/Pegawai.
- `rktimid` boleh null dan tetap tersedia pada raw payload. `rkid` SKP triwulanan
  tidak dianggap identitas yang sama; resolusi pengiriman tetap pekerjaan M5.
- `AnggotaRKAnggota.kipappAnggotaId ← String(anggotaid)` adalah referensi
  keanggotaan proyek yang boleh dipakai beberapa RK. **Bukan kunci upsert RK.**
- `rk_proyek` mensyaratkan Proyek, RK Ketua, Tim, periode, dan Pegawai aktif yang
  sudah dipetakan. Urutan bootstrap: sync Menara → `tim_matriks` → `proyek` →
  `rk_proyek`. Parent yang hilang atau tidak konsisten menggagalkan entri dengan
  petunjuk scope prasyarat; jangan membuat stub hierarki dari baris RK tersebut.
  Gunakan relasi Proyek tersimpan untuk memverifikasi induk. `timkerjaid` wajib
  cocok; `timkerjaidlevel2` nullable tidak otomatis mengganti induk Tim.
- Dalam satu payload, kemunculan berulang `rkproyekid` dengan data normalisasi
  identik diproses sekali. Jika datanya berbeda, seluruh kemunculan ID itu gagal
  validasi sebelum write; entri ID lain tetap diproses.
- **Pembagian peran scope `proyek` vs `rk_proyek` (menghindari bentrok):** scope
  `proyek` **berhenti membuat `RKAnggota`** — ia tetap bertanggung jawab atas
  `Proyek` + `ProyekPIC` (keanggotaan proyek) saja. Pembuatan `RKAnggota` +
  `AnggotaRKAnggota` menjadi **tanggung jawab tunggal `rk_proyek`** (granularitas
  per-RK). Ini menghapus sumber baris kasar yang lossy ke depan.
- **Rekonsiliasi baris lama** mengikuti §4.5 dan menjadi syarat cutover.

### 4.3 Skema dan migration wajib

Tidak menambah kolom domain. Perubahan constraint berikut **wajib**:

- Hapus `@unique` pada `AnggotaRKAnggota.kipappAnggotaId` dan unique index
  `anggota_rk_anggota_kipapp_anggota_id_key`; ganti dengan index non-unique
  untuk lookup referensi anggota. Jangan mengubahnya menjadi partial unique,
  karena beberapa RK aktif memang dapat memakai anggotaid yang sama.
- Pertahankan unique global `kipappRkId` dan partial unique existing untuk
  `(rkAnggotaId, pegawaiId)` serta `(proyekId, code)` pada baris aktif.
- Migration schema harus direview dan diikuti `pnpm db:generate`. Backfill data
  lama terpisah dari perubahan index; tidak menebak `kipappRkId` dari anggotaid.

Pemetaan kolom existing yang ikut disegarkan:

- `Tim.kipappLevel ← leveltim`.
- `AnggotaTim.isKetua ← isketua` (sudah dipetakan; dipastikan ikut last-sync-wins).

Atribut kaya lain (`ketjenis` Utama/Tambahan, `capaian`/`progres`) milik M2 &
penanganan Tambahan → **tidak** menambah kolom di M1.

### 4.4 Dedup, impor ulang, dan reprocess

- Identitas payload sukses untuk reuse adalah `(scope, source, externalKey,
  payloadHash)`; `externalKey` yang tidak ada diperlakukan konsisten sebagai null.
  Hash tetap memakai SHA-256 atas `JSON.stringify(payload)` sesuai
  `kipapp-hash.ts`; ini bukan canonical JSON. Perbedaan urutan properti dapat
  menghasilkan hash berbeda, tetapi upsert domain tetap idempoten. Scope
  berbeda tidak boleh saling dianggap duplikat.
- Bila rekaman identik pernah OK, gunakan kembali raw payload dan batch-nya,
  lalu jalankan pencocokan state seperti reprocess. Tidak membuat salinan raw
  sukses dan **tidak langsung mengembalikan hasil historis berdasarkan hash**.
  Hanya baris domain yang berbeda yang ditulis; baris identik dihitung skipped.
- A → A menghasilkan state sama tanpa duplikasi; A → B → A menghasilkan A.
  Perubahan lokal pada field sumber dipulihkan saat A diimpor ulang, sedangkan
  field lokal yang dilindungi §4.1 tetap dipertahankan.
- Reprocess eksplisit memakai raw yang dipilih, termasuk status PARTIAL/ERROR,
  melalui validasi dan transform yang sama. Awal proses mengosongkan counter,
  errorDetails, errorMessage, dan finishedAt percobaan sebelumnya. Hasil akhir
  memperbarui raw dan batch bersama; metadata penerimaan/asli tidak diubah.
  Seperti reprocess existing, counter/status mewakili percobaan terakhir;
  riwayat setiap percobaan tidak ditambahkan pada M1.
- Akuisisi pekerjaan harus atomik agar satu raw tidak diproses bersamaan.
  Request kedua untuk raw yang sedang diproses mendapat konflik 409. Pemilihan
  raw sukses untuk reuse dan pembuatan raw baru harus diserialisasi untuk kunci
  dedup yang sama. Kegagalan worker tidak boleh meninggalkan kunci permanen:
  recovery harus membuktikan pemilik lama tidak dapat melanjutkan write.
- Write ingest yang menyentuh baris sama diserialisasi di database dalam
  transaksi entri. Last-sync-wins berarti commit entri terakhir yang berhasil;
  tidak ada janji atomisitas seluruh batch atau urutan menurut waktu capture.

### 4.5 Cutover RK hasil importer lama

Jangan menganggap satu calon RK dalam capture berfilter sebagai satu-satunya
tujuan. Preflight rilis menginventarisasi RK lama, association, aktivitas
**termasuk yang soft-deleted**, dan anchor RK yang sudah terisi. Hasilnya
menjadi input pemetaan yang dapat direview; tidak ada mutasi database saat review.

| Kondisi RK lama | Tindakan |
|---|---|
| Tidak ada aktivitas dan payload membawa RK pengganti valid | Dalam transaksi yang sama, buat/upsert RK per-ID lalu soft-delete RK kasar dan association lamanya; jangan hard delete |
| Memiliki aktivitas, satu tujuan yang telah diverifikasi melalui pemetaan eksplisit | Gunakan ulang ID RK lama untuk tujuan tersebut dan isi anchor; seluruh FK aktivitas tetap valid |
| Memiliki aktivitas, beberapa tujuan | Memerlukan pemetaan eksplisit setiap aktivitas ke RK tujuan; buat tujuan dan pindahkan FK dalam satu transaksi, lalu soft-delete RK lama yang sudah tidak dirujuk |
| Pemetaan belum ada, tidak lengkap, atau konflik | Pertahankan RK lama beserta aktivitas; seluruh kelompok Proyek/Pegawai tersebut gagal dengan detail `LEGACY_RK_MAPPING_REQUIRED`, tanpa membuat RK per-ID baru pada kelompok itu |

Pemetaan hanya menerima RK tujuan dari payload terverifikasi dalam Proyek dan
Pegawai yang sama. Field aktivitas, bukti, approval, serta hubungan Kegiatan
dipertahankan. Collision kode aktivitas di tujuan membatalkan transaksi dan
harus dilaporkan; jangan menghapus atau menamai ulang aktivitas secara otomatis.
Pemetaan harus aman diulang: bila anchor dan tujuan telah sesuai, tidak mengubah
jumlah RK/aktivitas. Migrasi kelompok lama menjadi pengecualian batas transaksi
per entri (§5): semua RK tujuan kelompok itu diproses atomik.

Mutasi cutover dijalankan sebagai langkah migrasi yang direview setelah database
target diverifikasi; bukan tindakan otomatis saat deploy schema. Bila tidak ada
data lama, preflight mencatat hasil kosong. Bila ada, rollout data terkait belum
selesai sampai pemetaan ambigu dituntaskan. Entri kelompok lain tetap dapat
sukses sebagai PARTIAL. Ini migrasi data M1; rekonsiliasi aktivitas bebas tetap M3.

Nilai `kipappRkId` existing yang asalnya tidak terbukti sebagai `rkproyekid`
memblokir cutover kelompok terkait sampai crosswalk eksplisit tersedia; jangan
menganggap angka existing sebagai ID jenis baru atau menggantinya secara massal.

### 4.6 Soft delete dan identitas yang pernah dipakai

- Query domain aktif tetap memfilter `deletedAt: null`.
- Sebelum create dengan ID KIPAPP, lookup rekonsiliasi juga memeriksa tombstone.
  Jika ID milik baris soft-deleted, **entri gagal** dengan detail
  `KIPAPP_ID_SOFT_DELETED`; tidak membuat pengganti dan tidak merestore otomatis.
  Pemulihan harus melalui tindakan eksplisit di luar ingest M1.
- Association aktif dengan induk RK/Proyek/Pegawai soft-deleted juga gagal;
  jangan memindahkan association ke RK baru atau mengambil alih RK lokal.
- Unique global untuk anchor dipertahankan, kecuali `kipappAnggotaId` yang
  menjadi referensi non-unique (§4.3). Association lama yang diarsipkan saat
  cutover tidak menghalangi pemakaian anggotaid pada beberapa RK baru.

## 5. Arsitektur & Alur

Mengikuti Clean Architecture repo dan pola integrasi yang ada — **tidak** menambah
abstraksi baru.

```
(tempel JSON hasil capture/ekstensi)
   │  POST /api/v1/integrations/kipapp/import   (auth: PPK/ADMIN_HR)
   ▼
withErrorMapping → auth() + policy PPK/ADMIN_HR → validasi envelope
   → resolve service melalui application/composition
   → reuse raw sukses / simpan KipappRawPayload + KipappImportBatch (§4.4)
   → validasi per entri → transform per-scope dalam transaksi entri
   → counter inserted/updated/skipped/failed, status OK/PARTIAL/ERROR
   → finalisasi raw + batch → invalidasi cache untuk write yang commit → response
```

- **Input = payload JSON**, bukan HTTP live ke KIPAPP. M1 **tidak** bergantung pada
  ekstensi (M5). Payload bisa dari tempel manual capture maupun, kelak, dari ekstensi.
- Logika tetap di `application/services/kipapp`; dependency diselesaikan lewat
  `application/composition/`. Route tetap boundary tipis dan memakai auth/policy
  serta error mapping bersama. Import dan reprocess memakai pipeline yang sama.
- **Validasi envelope:** scope valid, metadata valid, payload array tidak kosong.
  Kegagalan envelope → 400 tanpa write. Schema entri di
  `src/shared/validations/kipapp.validation.ts` diperiksa satu per satu, sehingga
  satu baris invalid tidak mencegah baris independen diproses.
- **Unit transaksi:** satu Tim beserta roster/RK Ketua untuk `tim_matriks`, satu
  Proyek beserta PIC untuk `proyek`, satu RK beserta association untuk `rk_proyek`.
  Kegagalan anggota bersarang membatalkan entri induknya. Resolusi organisasi
  dan periode mengikuti setiap entri, bukan menyalin konteks dari baris pertama.
  Semua write pendukung entri berada dalam transaksi yang sama. Pengecualian
  cutover: satu kelompok RK lama beserta seluruh tujuan (§4.5).
- Error entri ditangkap di luar transaksi yang gagal, lalu lanjut ke entri
  berikutnya. Counter sementara digabung hanya setelah commit. Transaksi grup
  yang gagal menghitung setiap entri RK di grup sebagai failed, tanpa menghitung
  write yang rollback. Detail disimpan pada `KipappImportBatch.errorDetails`
  sebagai `{ entryIndex, externalId?, code, message }` (indeks array mulai 0).
- **Status:** semua entri sukses, termasuk skipped → OK; ada sukses dan gagal
  → PARTIAL; tidak ada entri sukses → ERROR. Duplikat identik dalam payload
  mengikuti satu hasil entri kanonis; jumlahnya tidak menaikkan counter entitas.
  Kegagalan infrastruktur yang menghentikan loop → ERROR dengan indeks entri
  belum diproses; counter write yang sudah commit tetap dilaporkan.
- Finalisasi status/counter/error raw dan batch harus konsisten pada sukses
  maupun gagal, termasuk reprocess. Error percobaan lama tidak boleh tersisa.
  Recovery pekerjaan terputus mencatat keadaan terminal sebelum retry (§4.4).
- Invalidasi planning cache dilakukan bila ada write domain yang commit,
  termasuk PARTIAL atau ERROR setelah beberapa entri sukses. Jalur kegagalan
  finalisasi tidak boleh melewati invalidasi write yang sudah commit.
- Kontrak response import existing dipertahankan: HTTP 201 dengan
  `{ success: status !== 'ERROR', data: result }` setelah pemrosesan payload.
  Kegagalan auth/envelope/konflik pekerjaan memakai status HTTP boundary yang
  sesuai. Reprocess mempertahankan envelope existing dengan HTTP 200 untuk
  OK/PARTIAL dan 400 untuk ERROR pipeline. Counter dalam response harus sama
  dengan hasil batch yang dipersist.

## 6. Invariant & Kontrak yang Dijaga

- **Soft delete:** semua query aktif memfilter `deletedAt: null`; tidak ada hard delete.
- **Keunikan:** kunci bisnis aktif memakai partial unique index existing;
  anchor ID KIPAPP tetap unik global. `kipappAnggotaId` adalah referensi
  non-unique. Tombstone ditolak sesuai §4.6.
- **Idempotensi & dedup:** reuse raw sukses sesuai konteks §4.4; evaluasi state
  tetap berjalan. Upsert melalui anchor yang sah mencegah duplikasi entitas.
- **Transaction boundary** di service/repository (bukan route); tak menahan transaksi
  selama network call (di M1 tak ada network call — murni transform lokal).
- **Auth/authz:** impor hanya PPK/ADMIN_HR (kontrak existing dipertahankan).
- **Cache:** invalidasi setelah write commit, termasuk sukses sebagian.
- **Kepemilikan:** RK lokal tidak diambil alih; pengecualian pengaitan Menara dan
  crosswalk organisasi/periode dibatasi §4.1. Kode tampilan bukan bukti asal data.
- **Aktivitas existing:** tautan wajib, jumlah, bukti, dan field operasional
  dipertahankan selama cutover; konflik tujuan membatalkan seluruh kelompok.

## 7. Pengujian (TDD, Vitest)

Fixture existing: `tests/fixtures/kipapp/{proyek-sample,contoh_tim2}.json`;
referensi tambahan `docs/plan/{contoh_tim1,contoh_tim2,proyek}.json`.
Tambahkan fixture `rk_proyek` level 1 dan level 2 dari response capture lokal,
dengan data pegawai dianonimkan dan tanpa header/token capture.

| Perilaku | Bukti yang wajib diuji |
|---|---|
| Identitas dan kardinalitas | Dua `rkproyekid` dengan anggotaid sama menghasilkan dua RK; level 2 menerima `rktimid = null`; rkproyekid kosong/null ditolak; parent/Pegawai tidak cocok gagal |
| Konflik ID dalam payload | Baris ID sama identik diproses sekali; data berbeda menggagalkan seluruh kemunculan ID itu tanpa write |
| Last-sync-wins | Nama RK/level Tim berubah; A → A tanpa duplikasi; A → B → A berakhir A; A setelah edit lokal memulihkan field sumber dan menjaga field lokal |
| Dedup dan reprocess | Raw sukses direuse hanya untuk konteks yang sama; scope berbeda tidak tertukar; retry PARTIAL/ERROR mereset error/counter; request bersamaan tidak menggandakan raw atau entitas |
| Kepemilikan | RK lokal dengan kode mirip ingest tetap utuh; NIP Menara boleh mendapat anchor kosong; anchor Pegawai berbeda ditolak; role/atasan/NIP tidak tertimpa |
| Hierarki dan stub | IKU stub/RK Ketua tidak duplikat; FK selalu aktif; perubahan induk konflik; metadata tiap entri tidak memakai konteks baris pertama |
| PARTIAL dan rollback | Entri invalid di tengah batch tidak menghalangi entri berikutnya; gagal setelah write awal mengembalikan seluruh entri; semua gagal → ERROR; counter rollback nol |
| Cutover | Tanpa aktivitas, satu tujuan terverifikasi, banyak tujuan dengan pemetaan lengkap, pemetaan hilang/ambigu, collision kode aktivitas, retry dan rollback; aktivitas/bukti tetap utuh |
| Tombstone | Impor → soft delete → payload berbeda/reprocess ditolak terarah tanpa duplikasi atau restore; induk soft-deleted juga ditolak |
| Boundary dan cache | PPK/ADMIN_HR diterima, role lain ditolak; envelope invalid 400; raw sedang diproses 409; cache invalid setelah commit parsial termasuk jalur error finalisasi |
| Scope proyek | Hanya Proyek/PIC yang dibuat; test lama yang mengharapkan RK dari scope proyek dipindahkan ke kontrak rk_proyek |

Urutan implementasi dan verifikasi:

1. Schema/index dan fixture → verify: review SQL, `pnpm db:generate`, test
   constraint terarah setelah `pnpm test:setup` dengan database `kinara_test`.
2. Validasi, kepemilikan, dedup, dan transform → verify: test gagal yang
   mereproduksi setiap kasus, lalu unit tanpa DB dan integration terarah hijau.
3. Cutover serta concurrency → verify: dry-run pemetaan, rollback, retry, dan
   proses bersamaan pada `kinara_test`; preflight target rilis hanya read-only.
4. Boundary import/reprocess → verify: unit boundary dan test API relevan,
   konsistensi response/batch, serta invalidasi cache.

Target coverage kode baru/berubah ≥80% dengan negative path bermakna; tidak
mengklaim gate otomatis per-file. Perubahan luas mengikuti type-check, lint,
suite dan coverage repo. Review dokumen saja memakai `git diff --check` dan
pencocokan path/kontrak terhadap source.

## 8. Di Luar Scope M1 (ditunda, tidak dibuang)

- RK **Tambahan** teamless (butuh `ketjenis` + penanganan teamless; bersama M3).
- **Renstra** (tujuan/sasaran/indikator → pengayaan `IKU`/tabel baru) dan **IKI**.
- Layer **SKP triwulanan** & resolusi `rkid` triwulanan (M5, saat kirim).
- **Ekstensi Chrome / sinkron otomatis / dorong pelaksanaan** (M5; butuh izin BPS/Direktorat SIS).
- **Penautan Aktivitas ↔ RK & status "belum tertaut"** (M2) dan **rekonsiliasi** (M3).
  Pengecualian: migrasi tautan RK kasar existing di §4.5 wajib untuk cutover M1.

## 9. Risiko & Pertanyaan Terbuka

- **Kestabilan ID upstream:** M1 mengidentifikasi objek endpoint `/rk/proyek`
  melalui `rkproyekid`. Capture lokal tidak membuktikan perilaku lintas tahun
  atau perubahan upstream; collision identitas/hierarki gagal terarah. Crosswalk
  ke `skp/rk.rkid` tetap M5 dan tidak mengubah identitas M1 secara diam-diam.
- **Data existing belum diperiksa:** preflight §4.5 wajib sebelum rollout,
  termasuk memastikan asal nilai `kipappRkId` yang sudah terisi. Pemetaan ambigu
  memblokir cutover kelompok terkait; tidak boleh diberi label migrasi selesai.
- **Payload berfilter:** tidak menjamin roster lengkap atau semua RK pegawai.
  M1 hanya menyegarkan baris yang dikirim dan tidak menyimpulkan penghapusan.
- **Ketergantungan API internal KIPAPP tak berdokumen** → rapuh bila KIPAPP berubah;
  M1 memitigasi dengan menerima payload JSON (bukan memanggil KIPAPP langsung).
- **Governance:** rollout pengumpulan data lintas-pegawai perlu izin BPS/Direktorat
  SIS (tidak memblok pembangunan M1 sisi Kinara).

## 10. Definition of Done M1

- Scope `rk_proyek` ada (validasi Zod + transform + rute menerima), mengisi
  `AnggotaRKAnggota.kipappRkId` dari `rkproyekid`, satu `RKAnggota` per ID,
  termasuk level 2 dengan `rktimid = null` dan beberapa RK ber-anggotaid sama.
- Aturan last-sync-wins berlaku untuk `IKU`/`RKKetua`/`RKAnggota`/`Tim`/`Proyek`
  menurut kepemilikan §4.1; RK lokal tidak diambil alih, field lokal terjaga.
- A → B → A dan pemulihan field sumber setelah edit lokal berhasil; reuse raw
  sukses tidak melewati evaluasi state. Reprocess, status/counter, dan concurrency
  mengikuti §4.4–§5.
- `Tim.kipappLevel` terisi dari `leveltim`.
- Cutover data lama punya preflight dan pemetaan yang direview; tidak ada
  kelompok ambigu yang dinyatakan selesai, aktivitas dan bukti tetap utuh.
- Invariant terjaga: tombstone ditolak terarah, transaksi per entri/kelompok,
  PARTIAL, dedup, auth PPK/ADMIN_HR, dan invalidasi cache setelah commit.
- Test tersempit hijau (positive + negative), coverage ≥80% untuk kode baru/berubah.
- Migration penggantian unique index `kipappAnggotaId` dengan index non-unique
  direview, dijalankan di test, dan `pnpm db:generate` selesai. Unique anchor
  `kipappRkId` serta partial unique kunci bisnis tetap terjaga.
