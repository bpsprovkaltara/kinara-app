# Plan 003: Otorisasi bahan — policy objek untuk [id], policy GET list-by-parent, membership rk-anggota

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- src/app/api/v1/bahan/ src/app/api/v1/tim/[id]/bahan/ src/app/api/v1/proyek/[id]/bahan/ src/app/api/v1/kegiatan/[id]/bahan/ src/app/api/v1/kegiatan/[id]/rk-anggota/route.ts src/application/policies/access-tim-bahan-policy.ts src/core/use-cases/bahan/`
> Mismatch excerpt = STOP.

## Status

- **Priority**: P1 (security)
- **Effort**: M
- **Risk**: MED (bisa membatasi alur UI yang selama ini terbuka — perlu negative test per peran)
- **Depends on**: 005 direkomendasikan dulu (policy traversal dipakai ulang di sini); bisa jalan paralel
- **Category**: security
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

Dua celah pada subsistem bahan (library bahan/unit kerja):
1. `GET/PATCH/DELETE /api/v1/bahan/[id]` hanya cek `auth()` — pegawai mana pun
   bisa membaca, menimpa (termasuk menukar `filePath`/`scope`), atau
   meng-soft-delete bahan orang lain, termasuk bahan scope `PERSONAL`.
2. Sisi tulis `POST` di rute list-by-parent sudah memakai policy, tetapi
   `GET`-nya tidak (`tim|proyek|kegiatan/[id]/bahan`) — metadata bahan tim lain
   terbaca; `GET /kegiatan/[id]/rk-anggota` juga tanpa membership check.

## Current state

`src/app/api/v1/bahan/[id]/route.ts` — ketiga handler hanya:

```ts
const session = await auth();
if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
const { id } = await params;
const result = unwrap(await resolveUpdateBahanUseCase().execute(id, v.data)); // dsb.
```

Use case `UpdateBahan`/`DeleteBahan` (`src/core/use-cases/bahan/`) langsung
`repo.update`/`repo.softDelete` tanpa otorisasi.

Rute list-by-parent — POST beralamat policy, GET tidak. Contoh
`src/app/api/v1/tim/[id]/bahan/route.ts`:

```ts
/** GET — Daftar bahan terlampir pada tim. */
export async function GET(_req, { params }) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id: timId } = await params;
    const data = await resolveBahanRepository().listByTim(timId);
    return ok(data, { total: data.length });
  });
}
```

…sedangkan POST di file yang sama memanggil
`evaluateTimBahanAccessPolicy(prisma, pegawaiId, timId)` dan menolak dengan
`AuthorizationError` bila `!decision.allowed`. Pola serupa di
`proyek/[id]/bahan/route.ts` (POST → `evaluateProyekEditAccessPolicy`) dan
`kegiatan/[id]/bahan/route.ts` (POST → `evaluateKegiatanAccessPolicy`).

`src/app/api/v1/kegiatan/[id]/rk-anggota/route.ts:16-36` — GET (dan POST no-op)
hanya cek session lalu `listRKAnggotaJoinByKegiatan(kegiatanId)`; tidak ada
`evaluateKegiatanAccessPolicy`.

Model `prisma/schema.prisma:679-703` (Bahan): `scope BahanScope @default(UNIT)`
(`PERSONAL | UNIT`), `createdById String? @map("created_by_id")` — ID **User**
(bukan Pegawai). Relasi link: `proyekLinks/kegiatanLinks/timLinks`.
`GET /api/v1/bahan` (list utama) sudah men-thread `viewerPegawaiId` untuk
PERSONAL — baca implementasinya dulu (Step 0) supaya semantic creator konsisten.

Policy exemplar: `src/application/policies/access-tim-bahan-policy.ts` — bentuk
`AccessDecision { allowed, reason?, context? }`; import `AuthorizationError`
dari `@/application/errors/AuthorizationError`. Test exemplar:
`tests/unit/application/policies/access-aktivitas-policy.test.ts` (mock prisma polos).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Unit | `pnpm test:unit -- tests/unit/application/policies/access-bahan-policy.test.ts` | pass |
| API/integration | `pnpm test -- tests/api/bahan` | pass (butuh `kinara_test`) |
| Type check / lint | `pnpm type-check` · `pnpm lint` | exit 0 |

## Scope

**In scope**:
- Buat `src/application/policies/access-bahan-policy.ts`
- `src/app/api/v1/bahan/[id]/route.ts` (GET/PATCH/DELETE)
- `src/app/api/v1/tim/[id]/bahan/route.ts` (GET)
- `src/app/api/v1/proyek/[id]/bahan/route.ts` (GET)
- `src/app/api/v1/kegiatan/[id]/bahan/route.ts` (GET)
- `src/app/api/v1/kegiatan/[id]/rk-anggota/route.ts` (GET + POST no-op)
- Test: `tests/unit/application/policies/access-bahan-policy.test.ts` (buat),
  `tests/api/bahan-authz.test.ts` (buat)

**Out of scope**:
- `POST /api/v1/bahan` dan `GET /api/v1/bahan` (list utama — sudah di-thread).
- Mengubah repository/use case bahan (otorisasi ada di route/policy, konvensi repo).
- `bahan/fetch-metadata` (plan 004), `bahan/tags`.

## Git workflow

Branch `fix/003-bahan-authz`; commit `fix(bahan): otorisasi objek + policy GET list-by-parent`. Tidak push tanpa instruksi.

## Steps

### Step 0: Verifikasi semantic creator

Baca `src/app/api/v1/bahan/route.ts` (list utama) + `PrismaBahanRepository.findAll`:
bagaimana PERSONAL difilter terhadap viewer (pegawaiId atau userId?).
Kebijakan di bawah memakai `createdById` (User id) — bila list utama ternyata
memfilter PERSONAL dengan `pegawaiId`, SELARASKAN: policy membandingkan
`createdById` terhadap `session.user.id`; bila lapangan yang dipakai list
utama berbeda, ikuti yang dipakai list utama dan catat di laporan.

### Step 1: Policy objek bahan

Buat `src/application/policies/access-bahan-policy.ts`:

```ts
/**
 * Modul: Policy: access-bahan-policy.ts
 * Tanggung jawab: Otorisasi akses objek bahan (read/update/delete).
 * Aturan: PPK/ADMIN_HR boleh semua; scope PERSONAL hanya creator;
 * scope UNIT: creator ATAU anggota tim/proyek/kegiatan yang melampirkan bahan itu.
 */
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ADMIN_ROLES } from ... // JANGAN — gunakan isAdminRole dari role-policy bila tersedia,
                                // atau duplikasi minimal sesuai plan 005. Lihat catatan.

export type BahanAccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isCreator: boolean; isAdmin: boolean };
};

export async function evaluateBahanAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  sessionUserId: string,
  bahanId: string,
): Promise<BahanAccessDecision> { ... }
```

Query satu `bahan.findFirst({ where: { id: bahanId, deletedAt: null } })`
dengan select: `createdById`, `scope`, dan `timLinks/proyekLinks/kegiatanLinks`
(parent id list). Logika:
- Admin (PPK/ADMIN_HR, cek `pegawai.role`) → allowed, `isAdmin: true`.
- `isCreator = bahan.createdById === sessionUserId`.
- `scope === 'PERSONAL'` → allowed hanya bila isCreator.
- `scope === 'UNIT'` → allowed bila isCreator ATAU viewer adalah anggota aktif
  (`deletedAt: null`) dari salah satu tim yang ter-link via `timLinks`,
  ATAU anggota RK Anggota dari proyek yang ter-link via `proyeks` —
  SAMPUHKAN dengan yang paling sederhana yang lolos test: anggota tim ter-link
  saja sudah memadai untuk plan ini (catat keterbatasan di komentar).
- Semua query traversal WAJIB filter `deletedAt: null` (invariant soft delete).

### Step 2: Pasang policy di `[id]` route

Di ketiga handler `src/app/api/v1/bahan/[id]/route.ts`, setelah auth:

```ts
const pegawaiId = getPegawaiIdFromSession(session);
if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });
const decision = await evaluateBahanAccessPolicy(prisma, pegawaiId, session.user?.id ?? '', id);
if (!decision.allowed) {
  //NotFound bila bahan tidak ada (reason 'Bahan not found'), selain itu AuthorizationError.
  throw decision.reason === 'Bahan not found'
    ? new NotFoundError('Bahan not found')
    : new AuthorizationError(decision.reason || 'Forbidden');
}
```

Tambahkan import `prisma` dari `@/infrastructure/database/prisma/client`
(konvensi singleton — lihat route tim-bahan). JANGAN ubah bentuk respons
sukses (`ok(...)`, `noContent()`).

### Step 3: Policy di GET list-by-parent + rk-anggota

- `tim/[id]/bahan` GET: salin blok policy dari POST file yang sama
  (`evaluateTimBahanAccessPolicy` + `AuthorizationError`).
- `proyek/[id]/bahan` GET: pakai policy yang POST pakai
  (`evaluateProyekEditAccessPolicy` — baca file untuk nama pastinya; bila
  policy itu khusus edit dan ada varian read, pakai varian read).
- `kegiatan/[id]/bahan` GET: `evaluateKegiatanAccessPolicy` (nama persis dari POST).
- `kegiatan/[id]/rk-anggota` GET+POST: `evaluateKegiatanAccessPolicy(prisma, pegawaiId, kegiatanId)`;
  tolak dengan `AuthorizationError` bila tidak allowed.

### Step 4: Test

Unit `tests/unit/application/policies/access-bahan-policy.test.ts`
(pola exemplar): admin bypass; creator PERSONAL allowed; non-creator PERSONAL
denied; creator UNIT allowed; anggota tim ter-link UNIT allowed; outsider
denied; bahan ter-soft-delete → not found; parent ter-soft-delete → tidak
memberi akses.

API `tests/api/bahan-authz.test.ts` (DB `kinara_test`; follow pola
`tests/api/tim.test.ts` untuk setup session/hierarchy):
1. Pegawai B PATCH/DELETE bahan creator pegawai A scope PERSONAL → 403.
2. Pegawai A update bahan sendiri → 200.
3. Anggota tim X GET `/tim/X/bahan` → 200; pegawai luar → 403.
4. Pegawai luar GET `/kegiatan/{id}/rk-anggota` → 403.

## Test plan

Step 4. Positive + negative per peran. Verifikasi akhir semua command hijau.

## Done criteria

- [ ] Semua test baru hijau; `pnpm type-check` + `pnpm lint` exit 0
- [ ] `GET/PATCH/DELETE /bahan/[id]`, GET list-by-parent (3), dan
      `kegiatan/[id]/rk-anggota` memanggil policy (buktikan dengan `rg -n "evaluate" src/app/api/v1/bahan src/app/api/v1/tim/[id]/bahan src/app/api/v1/proyek/[id]/bahan src/app/api/v1/kegiatan`)
- [ ] Tidak ada perubahan bentuk respons sukses
- [ ] `plans/README.md` diperbarui

## STOP conditions

- Step 0 menemukan semantic PERSONAL/creator yang tidak bisa direkonsiliasi
  dengan `createdById` — laporkan temuan sebelum lanjut.
- Policy `evaluateProyekEditAccessPolicy`/`evaluateKegiatanAccessPolicy`
  ternyata menolak anggota read-only (hanya ketua) sehingga GET untuk anggota
  tim sah ikut terblokir — LAPORKAN; jangan melonggarkan policy existing
  sendirian (keputusan produk: apakah anggota boleh melihat daftar bahan tim).
- UI dashboard mengandalkan GET terbuka (mis. panel bahan proyek untuk
  non-anggota) dan test manual menemukan regresi — laporkan layar mana.

## Maintenance notes

- Plan 005 menambah `deletedAt: null` pada policy existing; policy baru ini
  sudah harus memakainya sejak awal (tidak menunggu 005).
- Bila nanti ATASAN/AUDITOR diberi read bahan, cabang role ada di satu tempat:
  `evaluateBahanAccessPolicy`.
- Reviewer: perhatikan policy UNIT yang sengaja dibatasi ke `timLinks`
  (keterbatasan tercatat) — pastikan tidak ada UI yang menjanjikan lebih.
