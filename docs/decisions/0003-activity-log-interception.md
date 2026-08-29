# ADR 0003: ActivityLog interception (prototype Pegawai)

Date: 2026-08-29
Status: Accepted (prototype) — rollout entity lain = plan terpisah

---

## Context

Model `ActivityLog` sudah ada di `prisma/schema.prisma` (tabel `activity_logs`,
index entity/actor/created_at, FK `actorId → User`), tetapi sebelum spike ini
`rg ActivityLog src/` = nol writer. Lima dokumen menjanjikan audit trail
(README, CHANGELOG 0.1.0, `docs/database.md`, `docs/runbook.md`,
`docs/ARCHITECTURE.md`) sementara tabel produksi kosong — resep runbook
operator memakai entity `TaskItem` yang sudah mati.

Untuk sistem penilaian kinerja ASN, "siapa mengubah angka ini kapan" adalah
kebutuhan oversight inti. Spike ini memilih titik interception dan membuktikan
satu entity (`Pegawai` update + softDelete) sebelum rollout.

---

## Options

| Opsi | Cara | Operasi tertangkap | Coupling tx | Risiko |
|---|---|---|---|---|
| **1. Prisma `$extends`** di `client.ts` | Hook query semua model | create/update/delete otomatis; **bukan** `$queryRaw` / detail field `updateMany` | In-tx alami | Coupling global; sulit exclude Menara/KIPAPP volume tinggi |
| **2. Writer eksplisit di repository** (terpilih) | `writeActivityLog(tx, …)` dipanggil dari repo | Hanya yang di-wire manual | In-tx eksplisit | Butuh disiplin per-repo; typed & teruji |
| **3. Out-of-band di use case/route** | Tulis log setelah commit | Semua yang diingat pemanggil | Di luar tx bisnis | Log bisa hilang bila proses mati setelah commit |

### Hasil ukur prototype (opsi 2, entity Pegawai)

| Metrik | Nilai |
|---|---|
| LOC writer (`activity-log-writer.ts`) | 60 |
| Delta `PrismaPegawaiRepository` update+softDelete | +32 / −2 |
| Operasi tertangkap | `update` (diff field-level), `softDelete` (satu baris) |
| Di luar jangkauan prototype | `create`, `restore`, `toggleActive`, `updateMany`, raw SQL, entity lain |
| Konsistensi in-tx | Terbukti: integration test rollback → 0 baris log |
| Dampak unit suite existing | Hijau tanpa ubah test bisnis Pegawai (writer opt-in via `actorId?`) |

---

## Decision

**Pakai opsi 2 — writer eksplisit in-tx di repository**, dipasang dulu hanya
pada `Pegawai.update` / `Pegawai.softDelete`.

- `writeActivityLog(tx, entry)` di
  `src/infrastructure/audit/activity-log-writer.ts`.
- `actorId` opsional di interface/use case/route: tanpa aktor → tidak ada log
  (pemanggil lama tetap valid).
- Route `PATCH`/`DELETE /api/v1/pegawai/[id]` meneruskan `session.user?.id`.
- Rollout entity lain = plan baru; jangan menambah writer sebelum baca ADR ini.

### Konvensi (wajib diikuti writer baru)

| Aspek | Putusan |
|---|---|
| `verb` | `<entity>.<aksi>` — mis. `pegawai.update`, `pegawai.delete` |
| `oldValue`/`newValue` | `string?` — string apa adanya; non-string → `JSON.stringify`; null/undefined → null |
| `epoch` | Unix epoch detik (`Date.now()/1000`) |
| Sync vs out-of-band | **In-tx** dengan mutasi bisnis (konsistensi > ketersediaan log) |
| `actorId` | WAJIB FK User — belum ada aktor sistem |

### Verb vocabulary (awal)

| Verb | Arti |
|---|---|
| `pegawai.update` | Diff field-level pada Pegawai |
| `pegawai.delete` | Soft delete Pegawai |
| `aktivitas.create` / `.update` / `.delete` | Cadangan rollout |
| `menara.sync.batch` | Cadangan — satu baris per batch, bukan per-record |
| `kipapp.import.batch` | Cadangan — idem + status PARTIAL di metadata |

---

## Consequences

Easier:

- Diff field-level teruji; rollback bisnis menghapus log.
- Tidak mengubah perilaku jalur tanpa `actorId`.
- Docs bisa mengatakan "prototype, rollout bertahap" tanpa berbohong.

Harder:

- Setiap entity baru butuh wiring manual + test.
- Menara/KIPAPP belum punya aktor sistem — batch verb tertunda.
- `oldValue` Pegawai bisa berisi PII (NIP/nama) — retensi/masking wajib
  sebelum rollout penuh.

---

## Open questions

1. **Aktor sistem** untuk Menara sync / KIPAPP import / cron — user sentinel
   atau `actorId` nullable? Schema saat ini `actorId` non-null.
2. **Retensi & masking PII** di `oldValue`/`newValue` (NIP, nama, email).
3. **Purge/arsip** `activity_logs` — belum ada kebijakan.
4. Apakah `updateMany` bulk perlu log agregat (`metadata.count`) atau diabaikan?
5. Endpoint read API / UI riwayat untuk role AUDITOR — di luar spike.

---

## Follow-up

- Plan lanjutan: rollout per-entity (prioritas mutasi angka kinerja:
  Aktivitas, LaporanBulanan, IKU) + keputusan aktor sistem.
- Jangan klaim "audit trail seluruh entitas" sampai rollout selesai.
