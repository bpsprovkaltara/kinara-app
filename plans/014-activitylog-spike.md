# Plan 014: ActivityLog — SPIKE desain (ADR + prototype 1 entity + rekonsiliasi klaim docs)

> **Executor instructions**: Ini SPIKE/desain — deliverable-nya KEPUTUSAN
> (ADR), prototype terbatas SATU entity, dan konsistensi docs. BUKAN rollout
> penuh. Ikuti langkah; bila eksperimen membuka pertanyaan di luar daftar,
> catat sebagai open question, jangan memutuskan sendiri. Update baris status
> di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- prisma/schema.prisma docs/decisions/ docs/runbook.md README.md CHANGELOG.md docs/database.md docs/ARCHITECTURE.md src/infrastructure/database/prisma/client.ts`
> Mismatch excerpt = STOP.

## Status

- **Priority**: P3 (direction — stated-but-undelivered terbesar di repo)
- **Effort**: M (spike) — rollout penuh = L (di luar plan ini)
- **Risk**: LOW (prototype di branch; tidak ada perilaku produksi berubah)
- **Depends on**: none (013 membantu tapi tidak wajib)
- **Category**: direction
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

Model `ActivityLog` LENGKAP ada di schema (`prisma/schema.prisma:826-845`:
entityType/entityId/actorId/verb/field/oldValue/newValue/comment/metadata/epoch
+ 3 index, tabel `activity_logs`) — tetapi `rg ActivityLog src/` = NOL:
tidak ada writer, repository, use case, atau route. Sementara itu LIMA
dokumen menjanjikannya: README.md ("Audit trail pada seluruh entitas"),
CHANGELOG.md 0.1.0, `docs/database.md:273-297`, `docs/runbook.md:241-248`
(resep SQL operator — dengan entity `TaskItem` yang sudah mati, dua kali
stale), `docs/ARCHITECTURE.md:549,570`. Operator insiden akan menjalankan
query runbook dan mendapat tabel kosong — terbaca "logs dihapus", padahal
fitur tidak pernah ada. Untuk sistem penilaian kinerja pemerintah, "siapa
mubah angka ini kapan" adalah kebutuhan oversight inti (dan konsumen alaminya
role AUDITOR — plan 013).

Deliverable spike: KEPUTUSAN arsitektur tertulis (ADR 0003) + prototype
terbatas + docs berhenti berbohong.

## Current state

- Schema siap pakai (tidak perlu migration untuk spike).
- Tiga kandidat interception point yang harus dievaluasi (baca dulu):
  1. **Prisma client extension** (`$extends` di
     `src/infrastructure/database/prisma/client.ts` — baca bentuk singleton-nya)
     — menangkap semua operation model dalam tx yang sama; TIDAK menangkap
     `$queryRaw`/`$executeRaw` dan bulk `updateMany` detail field.
  2. **Repository base/template method** — 26 `Prisma*Repository` memakai
     pola manual seragam (`rg -c "deletedAt: null" src/infrastructure/database/repositories/`
     ≈163 situs) — butuh disiplin per-repo tapi eksplisit dan typed.
  3. **Out-of-band di layer use case/route** (write log SETELAH transaksi
     sukses) — paling sederhana, tapi log bisa hilang bila proses mati
     setelah commit, dan menambah round-trip di jalur hot.
- Kasus khusus yang wajib dianalisis dalam spike:
  - Menara sync (lease+fencing, `PrismaMenaraSyncRepository`) — volume besar,
    aktor sistem: log per-record = banjir; perlu verb batch (`sync.menara.snapshot`).
  - KIPAPP import batch (`kipapp-import-service.ts`) — idem, plus PARTIAL.
  - Release siklus / membership bulk delegation — transaksi multi-langkah:
    log HARUS ikut tx (konsistensi) atau out-of-band (ketersediaan)?
- Format field schema: `oldValue/newValue String?` — nilai non-string
  (Json/number) perlu konvensi serialisasi; `epoch Float` — konvensi isi
  (unix epoch detik? versi?).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Prototipe jalan | `pnpm test:unit -- tests/unit/infrastructure/audit/activity-log-writer.test.ts` | pass |
| Integration prototype | `pnpm test -- tests/integration/activity-log-spike.test.ts` | pass |
| Type check / lint | `pnpm type-check` · `pnpm lint` | exit 0 |

## Scope

**In scope**:
- Buat `docs/decisions/0003-activity-log-interception.md` (ADR — deliverable utama)
- Prototype: `src/infrastructure/audit/activity-log-writer.ts` (atau
  extension prisma) + wiring MINIMAL untuk SATU entity: `Pegawai.update`
  (via `PrismaPegawaiRepository` atau `src/app/api/v1/pegawai/[id]` —
  putuskan sesuai opsi terpilih) — menulis row ActivityLog dengan
  actorId dari session.
- Test prototype (unit + 1 integration).
- Rekonsiliasi klaim docs: `README.md`, `CHANGELOG.md` [Unreleased],
  `docs/runbook.md:241-248`, `docs/database.md`, `docs/ARCHITECTURE.md` —
  sesuai putusan (lihat Step 4).

**Out of scope**:
- Rollout ke entity lain; endpoint read API audit; UI riwayat.
- Mengubah schema/migration (model sudah ada).
- Menyentuh perilaku produksi entity lain.

## Git workflow

Branch `spike/014-activity-log`; commit `docs(adr): 0003 activity log interception`, `spike(audit): prototype writer Pegawai`, `docs: rekonsiliasi klaim audit trail`. Tidak push.

## Steps

### Step 1: Analisis tiga opsi → tulis ADR 0003

Format ADR ikuti `docs/decisions/0002-*.md` (baca dulu). Isi wajib:
- Context (bukti: schema ada, 0 writer, 5 klaim docs).
- Options dengan trade-off terukur (ukur di prototype Step 2: baris kode,
  jangkauan operasi tertangkap — create/update/delete/updateMany, coupling tx,
  dampak latensi jalur update pegawai).
- Decision + konsekuensi.
- Lampiran: tabel verb vocabulary (`pegawai.update`, `pegawai.delete`,
  `aktivitas.create`, `menara.sync.batch`, `kipapp.import.batch`, ...),
  konvensi serialisasi oldValue/newValue (usul: JSON.stringify, String field
  menyimpan JSON string; dokumentasikan), konvensi `epoch` (usul: unix epoch
  detik `Date.now()/1000`), keputusan sync-in-tx vs out-of-band.
- Open questions (mis. retensi/purge, PII di oldValue — NIP adalah PII!).

### Step 2: Prototype satu entity

Implementasi opsi TERPILIH untuk update+softDelete `Pegawai` saja:
- Tangkap diff field-level (oldValue/newValue per field berubah).
- actorId = User id dari session (route pegawai update — baca route untuk
  bentuk session).
- Tulis test unit (mock) + integration (kinara_test): update pegawai →
  row activity_logs muncul dengan verb/field benar; tx rollback di tengah
  (bila opsi in-tx) → TIDAK ada row log.

### Step 3: Ukur & catat

Di ADR, isi tabel hasil ukur: LOC interceptor, operasi tertangkap/di luar,
dampak test existing (`pnpm test:unit` masih hijau tanpa ubah?).

### Step 4: Rekonsiliasi docs (sesuai putusan)

- Bila ADR memutuskan LANJUT (rollout jadi plan berikutnya): README/ARCHITECTURE
  boleh PERTAHANKAN klaim dengan catatan status "prototype, rollout bertahap";
  runbook: perbaiki resep SQL (entity `TaskItem` → istilah sekarang) + catat
  bahwa tabel mulai terisi bertahap per-entity.
- Bila ADR memutuskan TIDAK JALAN / ditunda tanpa batas: HAPUS klaim audit
  trail dari README + ARCHITECTURE + database.md + runbook + CHANGELOG entry
  koreksi ("klaim audit trail ditarik; model dipertahankan untuk masa depan").
- CHANGELOG [Unreleased] mencatat putusan apa pun hasilnya.

## Test plan

Step 2 (unit + integration + rollback case). Semua test existing tetap hijau.

## Done criteria

- [ ] `docs/decisions/0003-activity-log-interception.md` ada, memuat tabel
      opsi + hasil ukur + verb vocabulary + open questions
- [ ] Prototype 1 entity jalan dengan test hijau (in-tx consistency TERBUKTI
      bila itu putusannya)
- [ ] Lima dokumen (README, CHANGELOG, runbook, database, ARCHITECTURE)
      konsisten dengan putusan (tidak ada klaim tanpa kode lagi)
- [ ] `pnpm type-check` + `pnpm lint` exit 0
- [ ] `plans/README.md` diperbarui + rekomendasi plan lanjutan (rollout atau drop)

## STOP conditions

- Analisis menemukan kebutuhan yang mengubah schema (mis. butuh kolom
  tenant/aggregate version) — STOP rollout rekomendasi, catat di ADR open
  questions, docs direkonsiliasi ke "dipending".
- Prototype opsi in-tx menyebabkan deadlock dengan transaksi pegawai —
  dokumentasikan, jatuhkan opsi, pindah out-of-band (atau sebaliknya) SESUAI
  bukti.

## Maintenance notes

- ADR 0003 adalah rujukan tunggal keputusan audit trail; jangan menulis
  writer baru sebelum membacanya.
- PII: oldValue pegawai bisa berisi NIP/nama — retensi & masking = open
  question WAJIB sebelum rollout penuh.
- Reviewer ADR: periksa tabel ukur punya angka nyata dari prototype, bukan
  perkiraan.
