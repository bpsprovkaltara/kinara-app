# Plan 013: Aktifkan peran AUDITOR — matriks akses read-all + branch metrics

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- src/application/policies/role-policy.ts src/core/use-cases/dashboard/GetDashboardMetrics.ts "src/app/(dashboard)/dashboard/page.tsx" src/app/api/v1/dashboard/metrics/route.ts`
> Mismatch excerpt = STOP.

## Status

- **Priority**: P3 (direction)
- **Effort**: M
- **Risk**: LOW (aditif read-only)
- **Depends on**: 005 (policy soft-delete dibereskan dulu supaya dasar bersih)
- **Category**: direction
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

`AUDITOR` ada di enum (`prisma/schema.prisma:852`), bisa DIPILIH admin di
modal edit pegawai (`src/presentation/components/.../edit-pegawai-modal.tsx:59`),
dan punya dashboard khusus (`src/app/(dashboard)/dashboard/page.tsx:41` →
`<AuditorDashboard>`) — tetapi `rg AUDITOR src/application src/core` = 0:
role-policy tidak memberi apa pun, `GetDashboardMetrics` tidak punya cabang,
sehingga auditor jatuh ke scope pribadi pegawai biasa. Dashboard oversight
yang menampilkan data pribadi = menyesatkan. README mengiklankan "RBAC lima
peran … Auditor".

**Asumsi material (dicatat, bisa dibantah operator)**: AUDITOR = read-all
organisasi (oversight), TANPA write apa pun. Alternatif: unit-scoped read.
Bila operator memilih unit-scoped, ganti langkah scope dengan
`unit-scope-policy.ts` — sisanya sama.

## Current state

- `src/application/policies/role-policy.ts` (75 baris, pure session): fungsi
  `isPPK`, `isAdminOrHR`, `canAccessIKU` (`['PPK','ADMIN_HR','ATASAN']`),
  `canAccessPegawai` (sama), `getScopedTimFilters` (PPK/ADMIN_HR `{}`,
  ATASAN unit, lainnya anggota).
- `src/core/use-cases/dashboard/GetDashboardMetrics.ts:29`:
  `const isPegawaiOnly = role !== 'PPK';` — cabang role lain via scope dari
  route (`src/app/api/v1/dashboard/metrics/route.ts:24-42`, cache key
  `:29-36` memuat role/pegawai/unit — VERIFIKASI bentuk key sebelum ubah).
- AuditorDashboard component sudah ada (bertahan data hook metrics) —
  verifikasi field yang dibutuhkannya (`rg -n "AuditorDashboard" src/` lalu
  baca komponen) terpenuhi oleh payload metrics yang sama.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Unit | `pnpm test:unit -- tests/unit/application/policies tests/unit/dashboard` | pass |
| Type check / lint | `pnpm type-check` · `pnpm lint` | exit 0 |

## Scope

**In scope**:
- `src/application/policies/role-policy.ts`
- `src/core/use-cases/dashboard/GetDashboardMetrics.ts`
- `src/app/api/v1/dashboard/metrics/route.ts` (hanya pemetaan scope utk AUDITOR bila perlu)
- Test: extend `tests/unit/application/policies/role-policy.test.ts`,
  `tests/unit/dashboard/get-dashboard-metrics.test.ts` (tambah kasus role)

**Out of scope**:
- Memberi AUDITOR write ke entity mana pun (eksplisit DILARANG).
- Merombak AuditorDashboard UI (kecuali field data tak tersedia — STOP kondisi).
- ActivityLog (plan 014 — pasangan alami tapi terpisah).
- `access-*` policy per-resource (read detail tetap lewat list scoping;
  bila nanti auditor butuh detail lintas tim, rencana lanjutan sendiri).

## Git workflow

Branch `feat/013-auditor-role`; commit `feat(auditor): scope read-all di role-policy dan metrics`. Tidak push.

## Steps

### Step 1: role-policy

Tambahkan (dokumentasi JSDoc Indonesia seperti fungsi sebelah):

```ts
/** AUDITOR: oversight read-only lintas organisasi. Tidak memiliki write. */
export function isAuditor(session: SessionWithRole): boolean {
  return session?.user?.pegawai?.role === 'AUDITOR';
}
```

Ubah:
- `canAccessIKU` / `canAccessPegawai`: include `'AUDITOR'` di daftar read.
- `getScopedTimFilters`: cabang AUDITOR → `{}` (lihat semua tim) — taruh
  SETELAH cabang PPK/ADMIN_HR.

### Step 2: Metrics scope AUDITOR

- Route `metrics/route.ts`: bila ada pemetaan role→scope (baca dulu), AUDITOR
  → scope org-wide seperti PPK (role 'PPK' treatment) TANPA isKetua flags.
- Use case `GetDashboardMetrics.ts:29`: `const isPegawaiOnly = role !== 'PPK' && role !== 'AUDITOR';`
  (verifikasi efek variabel ini ke repo.findScoped* — pastikan AUDITOR
  mendapat kumpulan data org-wide, sama seperti PPK).
- Cache key (route `:29-36`): pastikan key memuat role — bila ya, tidak ada
  langkah tambahan; bila tidak, tambahkan role ke key (dengan komentar bahwa
  auditor+ppk share payload org-wide boleh satu key gabungan "org-wide").

### Step 3: Verifikasi tidak ada jalur write untuk AUDITOR

`rg -n "isPPK|isAdminOrHR" src/app src/application/policies | rg -v role-policy`
— setiap gate write harus salah satu dari dua fungsi itu (AUDITOR otomatis
ditolak). Bila ada gate write yang membandingkan role secara manual
(`role === ...`), pastikan AUDITOR tidak lolos — laporkan daftar temuan.

### Step 4: Test

- role-policy.test.ts: `isAuditor` true/false; `canAccessIKU`/`canAccessPegawai`
  true untuk AUDITOR; `getScopedTimFilters` AUDITOR → `{}`.
- get-dashboard-metrics.test.ts: kasus role AUDITOR → payload setara PPK
  (assert field aggregate ada; mock repo sama dengan kasus PPK).

## Test plan

Step 4 (positive read + negative write-gate). Verifikasi akhir unit penuh hijau.

## Done criteria

- [ ] Semua test hijau; `pnpm type-check` + `pnpm lint` exit 0
- [ ] `rg -n "AUDITOR" src/application src/core` menunjukkan definisi scope
      (role-policy + metrics) — bukan nol lagi
- [ ] Tidak ada gate write yang memberi AUDITOR (Step 3 tercatat)
- [ ] `plans/README.md` diperbarui (termasuk asumsi read-all vs unit-scoped)

## STOP conditions

- AuditorDashboard ternyata butuh field yang tidak ada di payload metrics
  (mis. tren/audit history) — berarti kebutuhan produk lebih besar; STOP,
  laporkan daftar field.
- Operator/maintainer memilih unit-scoped setelah plan ini di-dispatch —
  eksekusi unit-scope variant, catat keputusan di README index.

## Maintenance notes

- Keputusan read-all tercatat di sini; bila muncul kebutuhan membatasi
  (mis. PII gaji), pecah per-resource dengan policy access terpisah.
- Setelah plan 014 (ActivityLog) jalan, AUDITOR adalah konsumen alami
  endpoint riwayat — rencanakan read API audit di sana.
- Reviewer: pastikan cache tidak membocorkan payload org-wide antar role
  berbeda bila key dibagi (lihat Step 2).
