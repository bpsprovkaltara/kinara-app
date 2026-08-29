# Plan 006: Bundle korektif kecil — bearer 401, kuota upload TOCTOU, race cleanup, rate-limit IP, Zod approve-proposal

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- src/infrastructure/auth/bearer-auth.ts src/infrastructure/auth/mobile-jwt.ts src/interface-adapters/http/map-error-to-http.ts src/infrastructure/uploads/staged-upload-service.ts src/app/api/v1/upload/route.ts src/infrastructure/auth/login-rate-limit.ts src/app/api/v1/auth/login/route.ts src/app/api/v1/aktivitas/[id]/approve-proposal/route.ts src/shared/validations/aktivitas.validation.ts .env.example`
> Mismatch excerpt = STOP.

## Status

- **Priority**: P1
- **Effort**: M (lima fix S)
- **Risk**: LOW–MED (per fix ada catatan)
- **Depends on**: 001 (test baseline auth — test login yang ada dipakai ulang)
- **Category**: bug / security
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

Lima defect terverifikasi di jalur auth/upload/login:
(a) bearer invalid → `Error` polos → 500, bukan 401 — klien mobile tidak
memacu re-login; (b) cek kuota upload di luar transaksi — upload paralel
tembus `UPLOAD_QUOTA_BYTES`; (c) cleanup orphan `unlink` file SEBELUM
re-cek klaim — file yang baru diklaim bisa terhapus → lampiran 404 permanen;
(d) rate limiter login ter-degrade jadi satu bucket per-email saat
`TRUST_PROXY` unset — attacker bisa lockout login pegawai arbitrer;
(e) `approve-proposal` membaca `body.siklusId as string` tanpa Zod —
satu-satunya route state-changing tanpa validasi.

## Current state

**Fix A — bearer 500.** `src/infrastructure/auth/bearer-auth.ts:16-18`:

```ts
if (authorization.length > 8_256 || !/^Bearer\s+/iu.test(authorization) || !secret) throw new Error('Token Bearer tidak valid');
```

`src/infrastructure/auth/mobile-jwt.ts:80` juga `return new Error('Token Bearer tidak valid')`.
`src/interface-adapters/http/map-error-to-http.ts:20-54`: hanya `AppError`
dipetakan (400/403/404/409); selain itu 500 `INTERNAL_SERVER_ERROR`. Tidak
ada kode 401 di mapper.

**Fix B — kuota TOCTOU.** `src/infrastructure/uploads/staged-upload-service.ts:8-21`
— `assertUploadQuota` aggregate di luar transaksi; insert `stagedUpload.create`
terjadi belakangan di `src/app/api/v1/upload/route.ts:59-76` (cek baris 59,
write file 66, insert 68).

**Fix C — cleanup race.** `staged-upload-service.ts:47-56`:

```ts
for (const row of rows) {
  try { await unlink(resolveContainedUploadPath(uploadDir, row.storedPath)); } catch { }
}
const result = await db.stagedUpload.deleteMany({ where: { id: { in: ... }, claimedAt: null } });
```

**Fix D — rate limit.** `src/infrastructure/auth/login-rate-limit.ts:38-47` —
key = HMAC(ip,email); `src/app/api/v1/auth/login/route.ts:13-16` — `clientIp`
mengembalikan `'unknown'` kecuali `TRUST_PROXY === 'true'` → semua client
berbagi bucket per-email → 5 kegagalan anonim mengunci email itu 15 menit.
`.env.example` tidak mendokumentasikan `TRUST_PROXY`.

**Fix E — Zod.** `src/app/api/v1/aktivitas/[id]/approve-proposal/route.ts:36-37`:

```ts
const body = await request.json().catch(() => ({}));
const siklusId = body.siklusId as string | undefined;
```

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Unit terarah | `pnpm test:unit -- tests/unit/infrastructure/auth tests/unit/api` | pass |
| Integration upload | `pnpm test -- tests/integration` (atau suite upload yang ada — cek `rg -ln "upload" tests/`) | pass |
| Type check / lint | `pnpm type-check` · `pnpm lint` | exit 0 |

## Scope

**In scope**:
- Fix A: `src/infrastructure/auth/bearer-auth.ts`, `src/infrastructure/auth/mobile-jwt.ts`,
  `src/interface-adapters/http/map-error-to-http.ts`, AGENTS.md (satu baris
  kontrak error), test map-error + bearer existing.
- Fix B: `src/infrastructure/uploads/staged-upload-service.ts`, `src/app/api/v1/upload/route.ts`.
- Fix C: `src/infrastructure/uploads/staged-upload-service.ts`.
- Fix D: `src/infrastructure/auth/login-rate-limit.ts`, `.env.example`, AGENTS.md (env list), test login dari plan 001 diperluas.
- Fix E: `src/shared/validations/aktivitas.validation.ts` (tambah skema), `src/app/api/v1/aktivitas/[id]/approve-proposal/route.ts`.
- Test baru: `tests/unit/interface-adapters/map-error-to-http.test.ts` (bila belum ada — cek dulu), `tests/unit/infrastructure/uploads/staged-upload-service.test.ts`.

**Out of scope**:
- Perilaku rate limit ketika `TRUST_PROXY=true` (sudah benar).
- Redis fallback redesign.
- Route upload → V2 (plan 009).
- `NEXT_PUBLIC_APP_URL` dead var (dicatat di README, bukan scope ini).

## Git workflow

Branch `fix/006-correctness-bundle`; satu commit per fix (a–e), gaya `fix(auth): ...`, `fix(upload): ...`. Tidak push.

## Steps

### Fix A — AUTHENTICATION_ERROR → 401

1. `bearer-auth.ts`: ganti kedua `throw new Error('Token Bearer tidak valid')`
   menjadi `throw new AppError('AUTHENTICATION_ERROR', 'Token Bearer tidak valid')`
   (impor dari `@/application/errors/AppError` — infrastructure boleh impor
   application sesuai arah dependency).
2. `mobile-jwt.ts:80`: `return new Error(...)` → `return new AppError('AUTHENTICATION_ERROR', ...)`
   (cek konteks pemanggil — bila nilai return itu di-throw caller, pastikan
   tetap sampai ke `withErrorMapping` sebagai throw).
3. `map-error-to-http.ts`: tambah case sebelum `default`:

```ts
case "AUTHENTICATION_ERROR":
  return NextResponse.json(toBody(error.message, error.code, error.details), { status: 401 });
```

4. AGENTS.md bagian "kontrak response": tambah `AUTHENTICATION_ERROR` → 401
   pada daftar pemetaan (satu baris saja).
5. Update `tests/unit/.../bearer-auth.test.ts` (ada) — assert error adalah
   `AppError` berkode `AUTHENTICATION_ERROR`.

**Verify**: `pnpm test:unit -- tests/unit/infrastructure/auth` hijau. Manual:
`curl -H "Authorization: Bearer junk" localhost:3000/api/v1/pegawai` → 401
(setelah `pnpm dev`; opsional bila env tersedia).

### Fix B — kuota dalam transaksi

Ubah route `upload/route.ts`:

```ts
try {
  await prisma.$transaction(async (tx) => {
    await assertUploadQuota(tx, pegawaiId, file.size);
    await tx.stagedUpload.create({ data: { ... } });
  });
} catch (error) {
  // pertahankan pesan 413 kuota; error lain rethrow setelah cleanup file
}
```

`assertUploadQuota` signature sudah menerima `UploadDb` — `Prisma.TransactionClient`
structural-compatible dengan `Pick<PrismaClient,'stagedUpload'>`. Urutan baru:
validasi → transaksi (cek kuota + insert row) → write file → bila write gagal,
hapus row yang barusan di-insert (tambahkan itu: `catch` write →
`prisma.stagedUpload.deleteMany({ where: { storedPath: fileName } })` + rethrow).
Pertahankan pesan error 413 persis ("Kuota upload pengguna terlampaui.").

### Fix C — delete dulu, unlink kemudian

```ts
export async function cleanupOrphanedUploads(db, uploadDir, cutoff = ..., unlink = unlinkFile) {
  const rows = await db.stagedUpload.findMany({ where: { claimedAt: null, createdAt: { lt: cutoff } }, select: { id: true, storedPath: true } });
  let deleted = 0;
  for (const row of rows) {
    // Conditional delete = guard atomik: hanya hapus bila masih unclaimed.
    const res = await db.stagedUpload.deleteMany({ where: { id: row.id, claimedAt: null } });
    if (res.count === 1) {
      deleted += 1;
      try { await unlink(resolveContainedUploadPath(uploadDir, row.storedPath)); } catch { /* file hilang tidak boleh menggagalkan */ }
    }
  }
  return { deleted };
}
```

### Fix D — bucket IP sekunder

Di `login-rate-limit.ts` tambah bucket kedua yang TIDAK memakai email:

```ts
async ipKey(ip: string): Promise<string> { return `auth:mobile:ip:${ip}`; }
```

Kontrak di route: `clientIp(request)` — bila hasil `ip !== 'unknown'`:
- cek blocked: `isBlocked(emailKey) || isBlocked(ipKey)` → 429;
- gagal login: `recordFailure(emailKey)` + `recordFailure(ipKey)`;
- sukses: `clear(emailKey)` (IP bucket tidak di-clear — gagal akumulatif).
Bila `ip === 'unknown'`: perilaku lama (bucket email saja) — JANGAN buat
bucket global 'unknown' (itu malah DoS lebih luas).
Batasi IP bucket lebih longgar: `MAX_FAILURES` untuk IP = 30 (tambah konstanta
`MAX_IP_FAILURES = 30` — cek single condition di `isBlocked` dengan param, atau
method `isBlockedIp`). Implementasi bebas asalkan kontrak test terpenuhi.
`.env.example`: tambah

```
# Trust x-forwarded-for dari reverse proxy (Coolify/NGINX). Wajib "true" di
# belakang proxy agar rate limit login melihat IP client; tanpa ini bucket
# email tetap aktif namun tidak ada bucket per-IP.
TRUST_PROXY="false"
```

AGENTS.md daftar env: tambah `TRUST_PROXY`.
Test (extend `tests/unit/api/auth-login.test.ts` dari plan 001): dengan
`TRUST_PROXY=true` + header `x-forwarded-for`, dua kegagalan → `recordFailure`
dipanggil dengan key email DAN key ip.

### Fix E — Zod approve-proposal

`src/shared/validations/aktivitas.validation.ts` tambah:

```ts
export const ApproveAktivitasProposalSchema = z.object({
  siklusId: z.string().uuid().optional(),
});
```

Route: `const v = ApproveAktivitasProposalSchema.safeParse(await request.json().catch(() => ({})));`
`if (!v.success) throw new ValidationError('Validation failed', v.error.errors);`
`const siklusId = v.data.siklusId;` — sisanya tak berubah. (Cek nama file
validasi yang diimpor route aktivitas lain untuk nama modul yang benar.)

**Verify** per fix: unit test hijau; akhir `pnpm test:unit` hijau.

## Test plan

- A: map-error test baru (bila belum ada file): AppError AUTHENTICATION_ERROR → 401;
  non-AppError → 500; bearer test diperbarui.
- B: integration `staged-upload` — dua upload paralel tepat di batas kuota →
  tepat satu 413 (butuh `kinara_test`).
- C: unit `staged-upload-service` dengan mock db: row yang di-claim antara
  findMany dan deleteMany (mock deleteMany count 0) → unlink TIDAK dipanggil.
- D: extend auth-login test (kontrak di atas).
- E: unit kecil route approve-proposal (mock policy + use case): body
  `{ siklusId: 123 }` → 400 VALIDATION_ERROR; `{}` → tetap lanjut ke use case.

## Done criteria

- [ ] `pnpm test:unit` hijau; `pnpm type-check` + `pnpm lint` exit 0
- [ ] `rg -n "throw new Error\('Token Bearer" src/` kosong
- [ ] `rg -n "body.siklusId as string" src/` kosong
- [ ] `.env.example` memuat `TRUST_PROXY`; AGENTS.md kontrak + env diperbarui
- [ ] `plans/README.md` diperbarui

## STOP conditions

- Ada pemanggil `mobile-jwt` yang meng-catch `Error` secara spesifik
  (`instanceof Error` dengan cabang berbeda) — bila ditemukan dan perubahan
  mengubah alurnya, laporkan.
- Transaksi kuota menyebabkan deadlock/timeout pada test integration —
  laporkan sebelum mengubah pendekatan.
- Bentuk 413/400 response upload berubah dari pesan Indonesia existing —
  pertahankan persis; bila tak bisa, STOP.

## Maintenance notes

- Fix A menambah kode kontrak baru (`AUTHENTICATION_ERROR`) — docs/api.md
  rewrite (plan 012) harus memuatnya.
- Fix D: dokumentasikan di runbook bahwa di balang proxy tanpa `TRUST_PROXY`
  tidak ada pembatasan per-IP (hanya per-email).
- Reviewer: fix B mengubah urutan I/O (row dulu, file kemudian) — pastikan
  path cleanup-nya lengkap di semua cabang gagal.
