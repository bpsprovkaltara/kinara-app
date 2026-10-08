# Review spec M1 — Mirror & Ingest Graf KIPAPP

Tanggal: 2026-10-08. Kesimpulan: **perlu revisi sebelum implementasi**. Ada lima temuan P1 dan dua P2. Review mencocokkan spec dengan working copy service, schema, migration, test integrasi, dan response dalam capture lokal; tidak mengakses KIPAPP live atau database.

Tindak lanjut 2026-10-08: spec telah direvisi untuk seluruh temuan di bawah.
Temuan dan nomor baris berikut merekam draft sebelum revisi; status ini hanya
menyatakan perbaikan desain, bukan bahwa implementasi atau migrasi telah selesai.

| Temuan | Kontrak pada spec revisi |
|---|---|
| 1 — unique anggotaid | §4.2–§4.3: referensi non-unique dan migration wajib |
| 2 — rktimid null | §4.2: anchor rkproyekid, tanpa fallback, fixture level 2 |
| 3 — dedup historis | §4.4: reuse raw sukses dengan evaluasi state, uji A → B → A |
| 4 — migrasi aktivitas | §4.5: preflight, pemetaan eksplisit, rollback kelompok ambigu |
| 5 — kepemilikan | §4.1: predicate per entitas, pengecualian pengaitan Menara, collision ditolak |
| 6 — PARTIAL/transaksi | §5: validasi per entri, transaksi, status/counter dan error terdefinisi |
| 7 — tombstone | §4.6: lookup rekonsiliasi dan penolakan tanpa restore otomatis |

1. **[P1] Mapping `anggotaid` bertabrakan dengan unique index untuk multi-RK.**

   Lokasi spec: [§4.2, baris 95–105](2026-10-08-m1-kipapp-mirror-ingest-design.md#42-scope-baru-rk_proyek-mengisi-kipapprkid-otoritatif-untuk-rkanggota).

   Spec membuat satu `RKAnggota` dan `AnggotaRKAnggota` per RK, lalu selalu mengisi `kipappAnggotaId ← anggotaid`. Namun `prisma/schema.prisma:479` menetapkan `kipappAnggotaId` sebagai `@unique`, ditegakkan migration `20260522120000_kipapp_structural_integration/migration.sql:200`. Response pertama `/rk/proyek` dalam `docs/resources/kipapp-menyeluruh` (request sekitar baris 7660) memuat **52 RK dengan 33 anggotaid**. Contoh: anggotaid `3099842` dipakai RK `2912477` dan `2912869`. Penyimpanan RK kedua akan melanggar constraint; upsert berdasarkan anggotaid justru melebur dua RK kembali.

   Tetapkan kardinalitas dan migration: `anggotaid` adalah referensi keanggotaan yang boleh berulang pada beberapa RK, sedangkan identitas RK harus menjadi kunci unik yang tepat. Revisi dugaan “tanpa perubahan skema” di DoD. Uji dua RK berbeda dengan anggotaid yang sama, termasuk reimport.

2. **[P1] `rktimid` tidak tersedia untuk seluruh jalur berbasis tim.**

   Lokasi spec: §4.2, baris 90–100; §9, baris 182–183.

   Pernyataan bahwa `rktimid` unik per baris tidak berlaku pada semua capture. Response `/rk/proyek?...&leveltim=2` dalam `docs/resources/kipapp-menyeluruh` (request sekitar baris 8060) berisi **tujuh baris dengan `rktimid = null`**, sementara ketujuh `rkproyekid` berbeda dan seluruh baris memiliki `timkerjaid`, `rkketuaid`, serta `proyekid`. Ini masih jalur berbasis tim yang masuk M1. Kode `RKA-{rktimid}` dan anchor tersebut akan menolak data valid atau kehilangan identitas stabil.

   Putuskan identitas kanonis sebelum implementasi. `rkproyekid` adalah kandidat berdasarkan capture, tetapi makna dan kestabilannya tetap perlu dipastikan; jangan menyamakan dua jenis ID melalui fallback tanpa namespace/kontrak. Sertakan fixture level 1 dan level 2, kasus null, serta uji reimport tanpa duplikasi. Keputusan ini tidak aman ditunda sampai M5 karena menentukan identitas data M1.

3. **[P1] Dedup historis bertentangan dengan janji last-sync-wins.**

   Lokasi spec: §1, baris 17–20; §6, baris 146–147.

   `kipapp-import-service.ts:614–625` melewati transform bila hash pernah memiliki status OK, tanpa memeriksa keadaan data saat ini. Urutan impor **A → B → A** akan berakhir pada B: A terakhir dianggap duplikat historis. Demikian juga, perubahan lokal pada kolom asal KIPAPP tidak dipulihkan ketika payload yang sama diimpor ulang. Ini bertentangan dengan “selalu tersegarkan saat impor ulang”. Test A → A dalam spec tidak menangkapnya.

   Bedakan dedup penerimaan payload dari penerapan state, atau batasi kondisi skip sehingga hanya berlaku saat state relevan masih sesuai. Tetapkan konteks dedup, termasuk scope, dan semantik reprocess. Tambahkan A → B → A serta payload sama setelah perubahan lokal sebagai acceptance test.

4. **[P1] Pemecahan RK lama belum menentukan nasib aktivitas yang sudah terikat.**

   Lokasi spec: §4.2, baris 107–110; §9, baris 184–186.

   “Pecah/alihkan” RK kasar menjadi beberapa RK baru belum memberi aturan untuk memilih tujuan setiap aktivitas. `Aktivitas.rkAnggotaId` wajib (`prisma/schema.prisma:523`) dan menunjuk langsung ke RK lama. Importer lama memang membuat RK kasar dan association dengan `kipappAnggotaId` (`kipapp-import-service.ts:489–534`); keberadaan alur ini juga diuji oleh `tests/integration/kipapp/import-proyek.test.ts:31`. Membiarkan RK lama menghasilkan duplikasi, sedangkan memindahkan seluruh aktivitas ke salah satu RK secara arbitrer dapat salah mengatribusikan pekerjaan. Melepas tautan juga belum didukung schema M1.

   Tetapkan strategi cutover untuk RK tanpa aktivitas, RK dengan satu calon tujuan, dan RK dengan beberapa calon tujuan. Kasus ambigu harus memiliki tindakan eksplisit yang mempertahankan aktivitas dan melaporkan kebutuhan resolusi. Jadikan pemeriksaan data existing dan strategi tersebut syarat rilis, dengan uji retry, rollback, serta jumlah aktivitas yang tetap sama.

5. **[P1] Aturan kepemilikan belum dapat diterapkan konsisten pada tabel yang dipakai ulang.**

   Lokasi spec: §4.1, baris 77–82; §6, baris 152; §7, baris 165–166.

   Spec mengakui `RKAnggota` tidak mempunyai `kipapp*Id` (baris 68–69), tetapi aturan update dan test membedakan RK lokal melalui ada/tidaknya kolom tersebut. Kode deterministik saja tidak membuktikan asal baris: RK lokal dengan kode yang sama dapat bertabrakan. Pada tabel lain, aturan universal “null tidak pernah disentuh” juga bertentangan dengan fallback NIP yang ingin dipertahankan: `ensurePegawai()` mengisi `kipappPegawaiId` pada Pegawai Menara yang sebelumnya belum tertaut (`kipapp-import-service.ts:168–179`).

   Tetapkan predicate kepemilikan per entitas: misalnya RK diidentifikasi melalui association KIPAPP yang sah, termasuk penanganan association yang soft-deleted, sedangkan pengaitan Pegawai melalui NIP merupakan pengecualian eksplisit dengan daftar kolom terbatas. Tentukan hasil collision kode tanpa mengambil alih RK lokal. Uji RK lokal yang kodenya menyerupai hasil ingest dan Pegawai Menara yang belum memiliki ID KIPAPP.

6. **[P2] PARTIAL dan transaksi per entri membutuhkan perubahan pipeline yang belum dijabarkan.**

   Lokasi spec: §5, baris 129–140; §7, baris 168.

   Diagram menyatakan `$transaction` per entri dan satu entri invalid tidak menggagalkan batch. Implementasi saat ini memanggil parse atas seluruh array sebelum loop (`kipapp-import-service.ts:195,409`), tidak memakai `$transaction`, dan menangkap exception di tingkat batch (`:676–691`). Karena itu invalid schema menggagalkan seluruh payload, sementara kegagalan setelah beberapa write dapat meninggalkan data parsial dalam entri. PARTIAL yang sudah ada hanya mencakup jalur tertentu, seperti proyek tanpa tim (`:422–425`).

   Nyatakan delta eksplisit: validasi envelope, validasi dan transaksi setiap entri, isolasi error lalu lanjut ke entri berikutnya. Definisikan batas entri untuk roster bersarang, kapan counter digabung setelah commit, lokasi error yang disimpan, dan hasil ketika semua entri gagal. Uji invalid di tengah batch serta kegagalan setelah write awal untuk membuktikan rollback per entri dan keberhasilan entri berikutnya.

7. **[P2] Impor ulang ID yang telah soft-deleted belum memiliki kebijakan.**

   Lokasi spec: §6, baris 144–147.

   Partial unique index yang disebut spec berlaku untuk kunci bisnis tertentu, tetapi unique index `kipapp*Id` tetap global, termasuk pada baris soft-deleted. Lihat migration `20260522120000_kipapp_structural_integration/migration.sql:190–201`; migration `20260718120000_soft_delete_partial_uniques` tidak menggantikan index tersebut. Dengan lookup aktif `deletedAt: null`, ID yang sudah dihapus tidak ditemukan, tetapi create dengan ID yang sama tetap melanggar unique constraint.

   Tentukan apakah ID tersebut dipulihkan, tetap ditolak dengan hasil terdefinisi, atau ditangani dengan perubahan constraint yang disengaja. Bedakan lookup rekonsiliasi tombstone dari query domain aktif. Tambahkan skenario impor → soft delete → impor ulang dengan hash berbeda atau reprocess agar benar-benar melewati transform.

Verifikasi review awal: parsing XML/base64/JSON capture lokal berhasil untuk keempat response `/rk/proyek`; kardinalitas dan null dihitung dari data response. Temuan constraint dibandingkan dengan schema dan SQL migration. Test aplikasi tidak dijalankan karena ini review desain. `../../WORKFLOW.md` dan `../../PLAYBOOKS.md` tidak ditemukan pada workspace ini.

Verifikasi revisi: kardinalitas capture diperiksa ulang, termasuk konsistensi tiga ID yang muncul pada response berfilter; kontrak hash dan response reprocess dicocokkan dengan source. Spec dan catatan review diperbarui; source aplikasi dan database tidak diubah. Pemeriksaan whitespace dokumen bersih. Implementasi, migration, dan acceptance test yang tercantum pada spec masih merupakan pekerjaan berikutnya.
