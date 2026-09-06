# Implementation Plans

Dibuat skill `improve` pada 2026-08-28 terhadap commit `1b0bc67` (audit
4 subagent + vet manual). Eksekusi urut di bawah kecuali dependency bilang
lain. Setiap executor: baca plan penuh sebelum mulai, hormati STOP conditions,
update barismu saat selesai.

## Execution order & status

| Plan | Judul | Priority | Effort | Depends on | Status |
|------|-------|----------|--------|------------|--------|
| 001 | Test baseline — unit gate bebas DB + auth boundary + 4 policy | P1 | M | — | DONE (execute/plans bcda0f4) |
| 002 | IDOR list laporan-bulanan — clamp scope server-side | P1 | S–M | 001 (lunak) | DONE (execute/plans 1ef2424) |
| 005 | Policy traversal menghormati soft delete | P1 | S–M | — | DONE (execute/plans 62c0aa4) |
| 003 | Otorisasi bahan — policy objek + GET list-by-parent + rk-anggota | P1 | M | 005 (lunak) | DONE (execute/plans b2fd84d) |
| 004 | SSRF fetch-metadata — IP literal + redirect hop | P1 | M | — | DONE (execute/plans 7fc65e6) |
| 006 | Bundle korektif — bearer 401, kuota TOCTOU, cleanup race, rate-limit IP, Zod | P1 | M | 001 | DONE (execute/plans 87d4ac9) |
| 007 | Deps hygiene — security pins, lockfile sync, CI build+unit | P1 | M | 001 (lunak) | DONE (execute/plans a1a8df6) |
| 008 | Core layering — 9 impor Prisma/infra dihapus | P2 | M–L | 001 | DONE (execute/plans 0610f6d) |
| 009 | Route V2 completion — 12 route + use case auth/me | P2 | M–L | 001, 008 | DONE (execute/plans 1f15f83) |
| 010 | Dashboard metrics — paralelisasi + leaderboard SQL | P2 | M | 001 | DONE (execute/plans d5f3958, external) |
| 011 | generateNextCode race-safe (tx + retry P2002) | P2 | M | 001 | DONE (execute/plans 2ed9f88) |
| 012 | docs/api.md regenerasi + guard drift | P2 | M | 009 (lunak) | DONE (execute/plans 3cafeef) |
| 013 | Role AUDITOR — read-all + metrics branch | P3 | M | 005 | DONE (execute/plans 2dedc1c) |
| 014 | ActivityLog — spike ADR + prototype + rekonsiliasi docs | P3 | M | — | DONE (execute/plans 5123e21) |
| 015 | Pasang TimBahanPanel di /tim | P3 | S | 003 | DONE (execute/plans d08d6c9) |
| 016 | Migrasi arsitektur 5-repo — pnpm tunggal, upgrade, pagar lint, Track A/B | P1 | L | — | DONE — Tahap 0–4 (LAYER_MAX=0, CLIENT_FETCH=0, SIZE_MAX=3); kontrak di docs/refactor/ARCHITECTURE.md; sisa SIZE 3 file = backlog pemecahan |

Status: TODO | IN PROGRESS | DONE | BLOCKED (alasan satu baris) | REJECTED (rasional satu baris)

## Dependency notes

- **001** prasyarat semua plan test/refactor (jaring pengaman). Jalankan pertama.
- **002 → 005 → 003**: rantai security — scoping laporan → traversal bersih →
  policy bahan baru dibangun di atas traversal yang sudah benar.
- **003 → 015**: panel bahan tim dipasang SETELAH GET /tim/[id]/bahan
  bermembership-check (smoke manual 015 mengasumsikan policy jalan).
- **008 → 009**: composition/auth.ts (hasil 008) dipakai ekstraksi auth/me.
- **006 → 012**: kode `AUTHENTICATION_ERROR` 401 (006) harus terdokumentasi
  di api.md (012). 012 juga lebih baik setelah 009 (route bentuk final).
- **005 → 013**: role-policy/metrics disentuh 005 dulu supaya dasar bersih.
- 004, 007, 010, 011, 014 independen — boleh paralel kapan saja.

## Urutan eksekusi yang disarankan

1. 001 → 2. 002 → 3. 005 → 4. 003 → 5. 004 & 006 & 007 (paralel) →
6. 008 → 009 → 7. 010 & 011 (paralel) → 8. 012 → 9. 013 → 10. 014 → 11. 015.

## Findings considered and rejected

(dari audit 2026-08-28 — jangan re-audit tanpa alasan baru)

- **Bearer tidak fallback ke cookie; cron fail-closed; upload claim atomic;
  lease+fencing Menara; batching FCM; deadline ledger idempotent** — diverifikasi
  BERSIH oleh subagent security; bukan finding.
- **Dual lockfiles** — keputusan terdokumentasi AGENTS.md; hanya drift antar
  lockfile yang jadi finding (dibahas plan 007). **Digantikan 2026-09-05:**
  spec migrasi arsitektur (Bagian 1.5) menjadikan pnpm lockfile tunggal standar;
  pembersihan dieksekusi plan 016 Task 1.
- **Redis BYPASS fallback; Menara read-only; KIPAPP PARTIAL; docker-compose
  prod-only; coverage excludes presentation; partial unique index soft-delete** —
  by design.
- **`deletedAt: null` diulang manual 163× di repository** — gaya invariant yang
  dipilih repo; refactor query-base = perubahan desain, bukan debt cleanup.
- **next-auth beta / Zod 3 / Tailwind 3 major-lag** — posture; jadi evaluasi
  upgrade terjadwal, bukan plan drive-by. TS di AGENTS.md "5.7" vs lockfile
  5.9 — koreksi satu barah AGENTS.md bisa masuk plan 007 commit, opsional.
- **Artifacts root ter-commit (test_output.txt, audit-roles.mjs,
  check-anggota-status.ts, scratch/) + tsconfig include luas** — valid (DX-04)
  tapi TIDAK dipilih user untuk di-plan; bersihkan kapan pun sebagai chore
  terpisah (`git rm --cached`, `.gitignore` `/scratch`, sempitkan tsconfig).
- **`recharts` dead dependency (~0 impor)** — valid (DEPS-02); hilangkan
  sebagai chore satu-commit terpisah; JANGAN campur ke plan 007.
- **ATASAN tidak dapat akses laporan-bulanan (doc-drift SECURITY-08)** —
  keputusan produk tertunda; ditunda bersama plan 002 (lihat maintenance
  notes 002), bukan finding yang di-plan sendiri.
- **God-file regrowth 3× >800 baris; ADMIN_ROLES duplikat 3 policy; lint scope
  `src` saja; TRUST_PROXY/NEXT_PUBLIC_APP_URL doc; CHANGELOG beku; GUIDE.md
  TaskItem; README link architecture.md case-mismatch; api-client.ts zero-test;
  release atomicity mock-only; carryOver N+1; Menara sync per-record; siklus
  cron loop** — valid, prioritas bawah, tidak dipilih; jadi backlog bebas.
- **graphify-out/ di root** — gitignored, kosmetik.

## Catatan koordinasi

- Semua plan memakai pnpm lokal; CI tetap npm — perubahan dependency HANYA
  di plan 007 (dual-lockfile discipline di situ).
- Klien mobile ada di `../kinara-mobile` — plan 009 snapshot-first karena
  bentuk respons = kontrak eksternal.
- Verifikasi umum: `pnpm type-check`, `pnpm lint`, `pnpm test:unit`;
  integration butuh `kinara_test` via `.env.test` (`bash scripts/test-setup.sh`).
- **Setelah 014–015**: improve set `plans/` selesai dieksekusi. Follow-up di
  luar set: rollout ActivityLog per-entity (Aktivitas / LaporanBulanan / IKU +
  aktor sistem Menara/KIPAPP); panel bahan serupa di detail proyek/kegiatan
  sudah punya hook — backlog terpisah.
