# Audit Modul Aktivitas — POV Ketua Tim & Anggota Tim

Disusun: 2026-06-05

---

## Context

Modul **Aktivitas** (`src/.../aktivitas`) adalah simpul terakhir hierarki kinerja
(`RKAnggota → KegiatanRKAnggota → Aktivitas`) dan menampung alur kerja paling ramai:
pembuatan tugas (top-down oleh ketua, bottom-up usulan anggota), eksekusi, unggah bukti
(lampiran), submit review, verifikasi + penilaian oleh ketua, sampai carry-over antar siklus.
Karena ini modul yang paling banyak dipakai dua peran (ketua vs anggota) namun **nyaris tanpa
test** (hanya 2 unit test: DTO mapping + payload delegasi), dokumen ini:

1. Menyusun **katalog skenario test menyeluruh** (semua layer: entity, use case, policy, API, E2E/UI)
   yang membedakan POV ketua tim dan anggota tim.
2. Menginvestigasi dan mendaftar **mekanisme/proses yang kurang optimal atau bug**.

Temuan kritis dicatat sebagai backlog perbaikan.

---

## Peta Singkat Modul (Referensi)

| Aspek | Lokasi | Catatan |
|---|---|---|
| Entity + invariants | `src/core/entities/Aktivitas.ts` | `isActiveTask()`, `canSubmitForReview()`, `update()/softDelete()/restore()` |
| Use cases | `src/core/use-cases/aktivitas/*` | Create, Update, Get, List, Delete, BulkCreate, Propose, Approve/RejectProposal, SubmitForReview, VerifyCompletion |
| Policy | `src/application/policies/access-aktivitas-policy.ts` | `evaluateAktivitasAccessPolicy`, `evaluateCreateAktivitasAccess` → `isOwner \|\| isKetua \|\| isAdmin` |
| Authz helper (lama) | `src/shared/utils/check-authorization.ts` | `canAccessAktivitas`, `isKetuaTim` — dipakai verify/submit-review |
| List scope | `src/shared/utils/api-list-scope.ts` | `buildAktivitasListScope` → `buildRKAnggotaListScope` |
| API | `src/app/api/v1/aktivitas/route.ts`, `[id]/route.ts`, `[id]/verify/route.ts`, `[id]/submit-review`, `[id]/approve-proposal`, `[id]/reject-proposal`, `propose`, `bulk` | |
| Validasi | `src/shared/validations/aktivitas.validation.ts`, `aktivitas-lampiran.validation.ts` | |
| UI | `src/app/(dashboard)/task/page.tsx`, `components/task/{task-table-view,task-kanban-view,task-calendar-view,aktivitas-pelaksanaan-sheet}.tsx` | |

**Model peran (penting untuk semua skenario):**
- **isOwner** = pegawai ada di `RKAnggota.anggota[]` (M2M `AnggotaRKAnggota`).
- **isKetua** = pegawai ada di `Aktivitas → RKAnggota → Proyek → RKKetua → Tim → AnggotaTim` dengan `isKetua=true`.
- **isAdmin** = role `PPK`/`ADMIN_HR`.
- CRUD aktivitas: owner **atau** ketua. **Verifikasi/penilaian & approve/reject usulan: ketua saja.**

---

## SECTION A — Katalog Skenario Test

Tag prioritas: **[P0]** alur inti/role-gating, **[P1]** edge & integritas data, **[P2]** UX/regresi.
Tandai **(BUG)** untuk skenario yang saat ini **gagal/menyalahi ekspektasi** (lihat Section B).

### A1. Unit — Entity (`Aktivitas.ts`)
- [P1] Constructor: `code`/`name` kosong/whitespace → throw.
- [P0] `isActiveTask()`: TOP_DOWN selalu `true`; BOTTOM_UP `true` hanya jika `approvalStatus==='DISETUJUI'`, selain itu `false`.
- [P0] `canSubmitForReview()`: `true` hanya saat status ∈ {IN_PROGRESS, REVISI} **dan** `isActiveTask()`; status lain → `false`; BOTTOM_UP belum disetujui → `false`.
- [P1] `update()` mengembalikan instance baru, `updatedAt` diperbarui, props lama immutable.
- [P1] `softDelete()` throw bila sudah terhapus; `restore()` throw bila belum terhapus.

### A2. Unit — Use Cases

**CreateAktivitas**
- [P0] Sukses default `origin=TOP_DOWN`.
- [P1] Tolak bila `kegiatanId` bukan milik proyek yang sama (`assertKegiatanProyekMatch`).
- [P1] Tolak `code` duplikat (scope rkAnggotaId+kegiatanId); auto-generate `AKT-NN` bila code kosong.
- [P1] **(BUG)** terima `status='DONE'` tanpa men-set `completedAt`/nilai → state tidak konsisten (Section B#2).

**UpdateAktivitas**
- [P0] Status →DONE meng-auto-set `completedAt`; DONE→non-DONE meng-clear `completedAt`.
- [P1] **(BUG)** revert DONE→IN_PROGRESS **tidak** meng-clear `rentangNilai`/`dinilaiById`/`dinilaiAt` (Section B#4).
- [P1] **(BUG)** ganti `kegiatanId` **tidak** divalidasi proyek-match (beda dari Create) (Section B#3).
- [P1] Tolak `code` duplikat saat code diubah.

**ProposeAktivitas** — [P0] set `origin=BOTTOM_UP`, `approvalStatus=USULAN`, `status=TODO`; validasi kegiatan match.

**ApproveAktivitasProposal** — [P0] hanya untuk BOTTOM_UP+USULAN → DISETUJUI (+approvedById/At, clear reason); [P1] tolak bila TOP_DOWN atau sudah diputus.

**RejectAktivitasProposal** — [P0] BOTTOM_UP+USULAN → DITOLAK + `rejectionReason`; [P1] tolak bila bukan USULAN.

**SubmitAktivitasForReview** — [P0] precondition `canSubmitForReview()`; [P0] enforce `minLampiran` kategori (default 1, hitung lampiran non-REJECTED); [P0] set REVIEW; [P1] tolak bila BOTTOM_UP belum disetujui.

**VerifyAktivitasCompletion** (`VerifyAktivitasCompletion.ts`)
- [P0] Aktivitas tidak ditemukan → error.
- [P0] Status ≠ REVIEW → error "tidak dalam status REVIEW".
- [P0] Ada lampiran REJECTED → outcome **REVISI** (status REVISI).
- [P0] Ada lampiran PENDING (>0) → error "belum diverifikasi".
- [P0] `approved===0` → error "belum ada lampiran disetujui".
- [P0] Tanpa `rentangNilai` → error "rentang nilai wajib".
- [P0] Semua lolos → DONE + `completedAt` + `rentangNilai` + `dinilaiById` + `dinilaiAt`.

**DeleteAktivitas** — [P0] soft delete (`deletedAt`); [P1] error bila sudah terhapus.

**BulkCreateAktivitas** — [P1] transaksional, satu item gagal → rollback semua.

**carryOverToSiklus** (`PrismaAktivitasRepository`) — [P1] reset `status=TODO`, `carryOverCount+1`, set `siklusId` target, pertahankan/isi `originalDueDate`; [P1] **(BUG)** task REVIEW yang di-carry-over kehilangan konteks review tanpa peringatan (Section B#9).

### A3. Unit — Policy & Authorization (mock Prisma)

**evaluateAktivitasAccessPolicy** matriks: [P0] admin allowed; owner allowed; ketua allowed; non-member forbidden; aktivitas not found → `allowed=false`; [P1] `proyek/rkKetua/tim` null → `isKetua=false` (defensive traversal `access-aktivitas-policy.ts:54`).

**evaluateCreateAktivitasAccess** — [P0] matriks sama berbasis `rkAnggotaId`; rkAnggota not found.

**check-authorization helpers** — [P0] `isKetuaTim` true **hanya** saat `isKetua=true` & tim aktif; `canAccessAktivitas` mengembalikan `{canAccess,isOwner,isKetua}` benar untuk owner-bukan-ketua.

### A4. Integration — API Routes (pola `tests/api/*.test.ts`, mock repo/session)

**POST `/aktivitas`** — [P0] 401 no session; 400 body invalid; 403 non-owner & non-ketua; 201 owner; 201 ketua untuk anggota; [P1] **(BUG)** 201 saat `status='DONE'` (seharusnya ditolak/guarded, Section B#1/#2).

**GET `/aktivitas`** (list + scope) — [P0] 401; anggota hanya lihat task miliknya + task tim yang ia ketuai; ketua lihat semua task timnya; admin lihat semua; atasan lihat task se-unit; [P1] filter `pegawaiId`/`timId`/`kegiatanId`/`siklusId`/`status`; pagination; `limit>100` ditolak.

**GET `/aktivitas/[id]`** — [P0] 404 bila di luar scope; 200 dalam scope.

**PATCH `/aktivitas/[id]`** — [P0] 401; 403 non-member; owner update miliknya; ketua update milik anggota; [P0] **(BUG)** owner set `status='DONE'` langsung → lolos, melewati verify (Section B#1); [P1] **(BUG)** `kegiatanId` dipindah ke proyek lain → lolos (Section B#3); [P2] body `{}` kosong → no-op tapi success + invalidate cache (Section B#11).

**DELETE `/aktivitas/[id]`** — [P0] 403 non-member; owner/ketua soft delete; [P1] sudah terhapus → 400.

**POST `/aktivitas/[id]/verify`** — [P0] 401; **403 bila bukan ketua (owner dilarang)** ← role-gating kunci; 400 tanpa `rentangNilai`; 400 bila status ≠ REVIEW; lampiran REJECTED → `outcome=REVISI`; PENDING → 400; sukses → DONE.

**POST `/aktivitas/[id]/submit-review`** — [P0] owner submit (IN_PROGRESS→REVIEW); enforce min lampiran; 403 non-member.

**POST approve-proposal / reject-proposal** — [P0] **403 bila bukan ketua**; hanya BOTTOM_UP+USULAN.

**POST `/aktivitas/bulk`** (delegasi) — [P0] hanya ketua boleh auto-create RKAnggota dari `pegawaiId`; [P1] maks 200 item; campuran `rkAnggotaId`/`pegawaiId`.

### A5. E2E / Manual UI (Playwright atau uji manual terstruktur)

**POV Ketua** (`ketua@kinara.dev`):
- [P0] `/task` menampilkan segmented filter **"Semua / Tugas saya / Tugas anggota"** (`page.tsx:604`).
- [P0] Delegasi tugas ke anggota (bulk) muncul di daftar anggota.
- [P0] Pelaksanaan sheet pada task anggota status REVIEW → approve/reject lampiran → pilih nilai → "Verifikasi selesai" → task DONE.
- [P0] Reject 1 lampiran → "Verifikasi selesai" → task → REVISI.
- [P0] Approve/Reject usulan bottom-up anggota.
- [P1] Toggle `groupByTim`; warna spine per-tim.
- [P1] Drag kanban task anggota antar kolom.

**POV Anggota** (`anggota@kinara.dev`):
- [P0] `/task` hanya menampilkan task miliknya; **tidak** ada filter assignee-scope.
- [P0] Buat task sendiri; unggah bukti (file & URL); "Kirim verifikasi" terkunci sampai min lampiran terpenuhi.
- [P0] **Tidak** melihat tombol approve/reject lampiran, **tidak** bisa pilih nilai, **tidak** bisa verifikasi.
- [P0] Ajukan usulan bottom-up → menunggu persetujuan ketua.

**Cross / regresi:**
- [P0] **(BUG)** anggota drag task miliknya ke kolom **DONE** (kanban) atau pilih DONE di dropdown tabel → saat ini **berhasil**, seharusnya diblok/dikonfirmasi (Section B#1).
- [P1] Empty state (tanpa task) di tabel/kanban/kalender.
- [P1] Loading skeleton saat fetch & saat unggah lampiran (Section B#13).
- [P2] **(BUG)** View **Kalender** belum lengkap (Section B#14).
- [P2] Toast error saat mutation gagal (banyak `catch {}` kosong, Section B#12).

---

## SECTION B — Mekanisme / Proses Kurang Optimal (Lengkap)

Urut berdasarkan severity. Format: **#n [Severity]** judul — deskripsi → dampak → rekomendasi.

### Kritis (integritas alur kerja & data kinerja)

**#1 [CRITICAL] Status workflow bisa dilewati lewat PATCH/POST/Kanban/dropdown.**
`updateAktivitasSchema` (`aktivitas.validation.ts:65`, lalu `.partial()` di `:98`) menerima `status`
bebas termasuk `DONE`/`REVIEW`. PATCH (`[id]/route.ts:54-73`) hanya cek policy owner/ketua, **tanpa
guard transisi status**. UI mengikat ini langsung: Kanban drag (`task-kanban-view.tsx:463-468`) dan
dropdown tabel → `handleStatusChange` (`page.tsx:417-419`) → PATCH status apa pun.
→ **Dampak:** anggota (owner) bisa men-set task miliknya ke **DONE** atau **REVIEW** tanpa: submit-review,
cek min-lampiran, verifikasi ketua, maupun penilaian. Mematahkan desain "verifikasi = ketua saja"
(`verify/route.ts:27`). Data DONE jadi tidak tepercaya.
→ **Rekomendasi:** terapkan state-machine transisi di entity/use case (mis. larang →DONE/→REVIEW lewat
PATCH umum; arahkan ke `submit-review`/`verify`), atau batasi `status` yang boleh di-PATCH per peran;
beri konfirmasi + role-gating di Kanban/dropdown.

**#2 [CRITICAL] Tiga jalur "DONE" yang tidak konsisten.**
(a) `VerifyAktivitasCompletion` set `completedAt`+`rentangNilai`+`dinilaiById`+`dinilaiAt`;
(b) PATCH→DONE (`UpdateAktivitas.ts:39`) set `completedAt` saja, tanpa nilai/penilai;
(c) POST create `status='DONE'` (`CreateAktivitas`) tidak set `completedAt` **maupun** nilai.
→ **Dampak:** record DONE bisa tak punya skor/penilai, atau DONE tanpa `completedAt`. Laporan capaian &
penilaian kinerja salah/timpang.
→ **Rekomendasi:** jadikan `VerifyAktivitasCompletion` satu-satunya jalur ke DONE; jadikan
`rentangNilai`/`dinilaiById` syarat invarian untuk DONE.

### Tinggi

**#3 [HIGH] PATCH tidak memvalidasi `kegiatanId` lintas-proyek.**
`UpdateAktivitas.ts:30-46` hanya cek keunikan code; tidak memanggil `assertKegiatanProyekMatch`
(dipakai di Create). `updateAktivitasSchema` mengizinkan `kegiatanId` (`:96`).
→ **Dampak:** aktivitas bisa dipindah ke kegiatan milik **proyek lain** → hierarki rusak, scope/DTO
(`aktivitas-list.dto.ts`) salah memetakan tim.
→ **Rekomendasi:** panggil `assertKegiatanProyekMatch(rkAnggotaId, kegiatanId)` di UpdateAktivitas saat `kegiatanId` berubah.

**#4 [HIGH] Revert dari DONE meninggalkan nilai basi.**
`UpdateAktivitas.ts:37-44` meng-clear `completedAt` saat keluar dari DONE, tapi **tidak** meng-clear
`rentangNilai`/`dinilaiById`/`dinilaiAt`.
→ **Dampak:** task IN_PROGRESS/REVISI tetap membawa skor & penilai lama → data penilaian menyesatkan.
→ **Rekomendasi:** saat status keluar dari DONE, reset trio penilaian.

**#5 [HIGH] Dua jalur authorization paralel untuk resource yang sama.**
verify & submit-review pakai `canAccessAktivitas`/`isKetua` (`check-authorization.ts`), sedangkan
PATCH/DELETE/POST pakai `evaluateAktivitasAccessPolicy` (`access-aktivitas-policy.ts`).
`getAccessibleRKAnggotaIds` bahkan ditandai deprecated namun masih dalam util yang sama.
→ **Dampak:** logika otorisasi ganda → rawan drift; menyalahi aturan V2 di `CLAUDE.md` (resolve via
composition + policy).
→ **Rekomendasi:** konsolidasikan semua route aktivitas ke policy tunggal; pensiunkan helper lama.

### Sedang

**#6 [MEDIUM] Field bukti ganda: `Aktivitas.buktiUrl`/`buktiFilePath` vs tabel `AktivitasLampiran`.**
Alur verifikasi memakai `AktivitasLampiran`, tetapi entity masih punya `buktiUrl`/`buktiFilePath`
(diisi via create/update schema) yang tak dipakai alur review.
→ **Dampak:** sumber kebenaran bukti membingungkan; data bisa terisi tapi tak relevan.
→ **Rekomendasi:** tentukan satu sumber; jika legacy, deprecate field di entity/schema.

**#7 [MEDIUM] Asimetri read vs write untuk peran ATASAN.**
List scope memberi ATASAN akses **baca** task se-unit (`api-list-scope.ts:44-61,87-91`), tapi
`evaluateAktivitasAccessPolicy` hanya admin/owner/ketua → ATASAN **403** untuk semua tulis/verify.
→ **Dampak:** perilaku mungkin disengaja (supervisor read-only) tapi tak terdokumentasi/teruji →
mudah salah paham saat fitur supervisor ditambah.
→ **Rekomendasi:** dokumentasikan eksplisit + skenario test "ATASAN read-only".

**#8 [MEDIUM] Usulan bottom-up DITOLAK menjadi "yatim".**
`RejectAktivitasProposal` set `approvalStatus=DITOLAK` tanpa mengubah `status`; `isActiveTask()` jadi
`false` sehingga anggota tak bisa lanjut, tapi task tetap muncul di list.
→ **Dampak:** task tertolak menumpuk tanpa jalur tindak lanjut/penghapusan yang jelas.
→ **Rekomendasi:** sembunyikan/arsipkan DITOLAK di UI, atau sediakan aksi hapus/ajukan-ulang.

**#9 [MEDIUM] Carry-over menghapus konteks status tanpa peringatan.**
`carryOverToSiklus` mereset semua ke `TODO`. Task yang sedang REVIEW/REVISI (menunggu/berproses
verifikasi) ikut direset.
→ **Dampak:** progres review hilang saat siklus ditutup; lampiran yang sudah approved bisa
"tertinggal" konteksnya.
→ **Rekomendasi:** putuskan kebijakan eksplisit (mis. hanya carry-over status TODO/IN_PROGRESS, atau
pertahankan lampiran) + uji.

**#10 [MEDIUM] Handler API tidak memakai centralized error mapper.**
Route aktivitas (`route.ts`, `[id]/route.ts`, `verify/route.ts`) pakai `try/catch` manual →
`'Internal server error'` generik, bukan `with-error-mapping`/`map-error-to-http` (aturan V2 `CLAUDE.md`).
→ **Dampak:** pesan error tak konsisten, sulit dibedakan client; menyimpang dari arsitektur target.
→ **Rekomendasi:** bungkus dengan adapter helper terpusat.

### Rendah / UX

**#11 [LOW] PATCH body kosong `{}` valid (efek `.partial()`)** → no-op tetap `success` + `invalidatePlanningViews()` (revalidasi sia-sia). Rekomendasi: tolak update tanpa field bermakna.

**#12 [LOW] Banyak `catch {}` kosong di UI** (`page.tsx` submit create/edit/delete/inline) → kegagalan mutation tak memberi feedback eksplisit selain `isError`. Rekomendasi: toast error konsisten.

**#13 [LOW] State loading/mikro hilang** saat unggah lampiran & saat pelaksanaan sheet memuat lampiran (`aktivitas-pelaksanaan-sheet.tsx`); tak ada validasi ukuran file sebelum upload. Rekomendasi: indikator progres + batas ukuran.

**#14 [LOW] View Kalender belum lengkap** (`task-calendar-view.tsx`) — hanya grid; kanban tanpa empty-state. Rekomendasi: lengkapi atau sembunyikan tab sampai siap.

**#15 [LOW] Deteksi ketua di UI rapuh terhadap skala.** `isKetuaTim` (`page.tsx:222-228`) berasal dari
`useTimList({limit:100})`; bila pegawai mengetuai tim di luar 100 pertama → salah deteksi → tombol
ketua hilang. Rekomendasi: pakai endpoint `check-ketua` (sudah ada) sebagai sumber.

**#16 [LOW] Filter `status` hanya nilai tunggal** (`AktivitasListQuerySchema:110`) — tak bisa multi-status.
Rekomendasi: dukung array bila diperlukan UI.

**#17 [LOW] Tidak ada audit/owner eksplisit di Aktivitas.** Kepemilikan murni transitif via
`RKAnggota.anggota[]`; bila anggota dilepas dari RKAnggota, jejak siapa pembuat/penanggung jawab task
hilang. Rekomendasi: pertimbangkan `createdById`.

---

## Tindak Lanjut

### Reproduksi Temuan Kritis

**Reproduksi #1 (paling penting — bypass workflow DONE):**
Login sebagai `anggota@kinara.dev`, buka `/task`, drag salah satu task sendiri ke kolom **DONE** di
tampilan Kanban → amati task berpindah ke DONE tanpa `rentangNilai` (null) — ini mengkonfirmasi bypass.
Bandingkan dengan jalur benar: login sebagai `ketua@kinara.dev`, buka pelaksanaan sheet pada task
berstatus REVIEW, approve lampiran, pilih nilai, klik "Verifikasi selesai" → task baru menjadi DONE
dengan `rentangNilai` terisi.

**Reproduksi #3 (kegiatanId lintas-proyek):**
PATCH sebuah aktivitas dengan `kegiatanId` yang dimiliki proyek berbeda → amati respons 200 OK.
Konfirmasi: query aktivitas setelah PATCH → `kegiatanId` kini menunjuk ke proyek lain.

### Backlog Implementasi Test

Saat fase implementasi test (terpisah), ikuti urutan berikut:
1. **Mulai dari A2/A4 [P0]** — use case + API role-gating (`verify`, `approve-proposal`) dan semua
   skenario bertanda **(BUG)** sebagai regression guard.
2. **Lanjutkan A1/A3** — entity invariants + policy matrix (mock Prisma).
3. **Terakhir A5** — E2E/manual UI (Playwright atau uji manual terstruktur).

Ikuti pola `tests/api/*.test.ts` + `tests/utils/test-helpers.ts` (`createTestHierarchy`).
