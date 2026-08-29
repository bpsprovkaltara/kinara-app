# Plan 004: Hardening SSRF fetch-metadata — tolak IP literal, validasi tiap hop redirect

> **Executor instructions**: Ikuti plan langkah demi langkah. Jalankan setiap
> verifikasi sebelum lanjut. Bila "STOP conditions" terjadi, berhenti dan
> laporkan. Update baris status di `plans/README.md` saat selesai.
>
> **Drift check**: `git diff --stat 1b0bc67..HEAD -- src/app/api/v1/bahan/fetch-metadata/route.ts src/infrastructure/uploads/upload-security.ts`
> Mismatch excerpt = STOP.

## Status

- **Priority**: P1 (security)
- **Effort**: M
- **Risk**: MED (preview beberapa situs multi-CDN bisa gagal — trade-off disengaja: fail-closed)
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `1b0bc67`, 2026-08-28

## Why this matters

`POST /api/v1/bahan/fetch-metadata` membuat server melakukan GET ke URL dari
user. Guard private-IP saat ini bisa dilewati tiga cara:
1. **IP literal** (`http://127.0.0.1/`, `http://10.x.x.x/`, `169.254.169.254`):
   `dns.resolve4/6` MELEMPAR untuk hostname berbentuk IP → `.catch(() => [])`
   → daftar kosong → private-check terlewati.
2. **Redirect**: `redirect: 'follow'` — target redirect TIDAK pernah
   divalidasi ulang; opsi `follow` di-belakang `@ts-expect-error` diabaikan
   undici (bukan opsi fetch yang valid), jadi batas `MAX_REDIRECTS` pun tidak
   bekerja.
3. **DNS rebinding**: resolve-then-fetch memisahkan resolusi (check-then-act).

Server backend pemerintah yang bisa dipakai men-probe jaringan internal dan
membocorkan sinyal (title/description/favicon) dari responsnya.

## Current state

`src/app/api/v1/bahan/fetch-metadata/route.ts:103-137` (verbat):

```ts
// Resolve DNS dan blokir IP privat
const hostname = parsed.hostname;
let resolvedAddresses: string[] = [];
try {
  const v4 = await dns.resolve4(hostname).catch(() => [] as string[]);
  const v6 = await dns.resolve6(hostname).catch(() => [] as string[]);
  resolvedAddresses = [...v4, ...v6];
} catch {
  // Hostname tidak bisa di-resolve — lanjut dan biarkan fetch gagal alami
}

for (const addr of resolvedAddresses) {
  if (isPrivateIp(addr)) {
    throw new AuthorizationError('Akses ke alamat jaringan internal tidak diizinkan');
  }
}
...
const resp = await fetch(parsed.toString(), {
  signal: controller.signal,
  headers: { 'User-Agent': 'KinaraBot/1.0 (link-preview)', ... },
  redirect: 'follow',
  // @ts-expect-error: opsi non-standar didukung Node 18+ undici
  follow: MAX_REDIRECTS,
});
```

Fakta pendukung:
- `isPrivateIp(addr)` — helper di file yang sama (baca; mencakup RFC1918,
  loopback, link-local, dsb. — PERTAHANKAN daftarnya, tambah bila kurang:
  pastikan mencakup `0.0.0.0/8`, `100.64.0.0/10` (CGNAT), `fc00::/7`,
  `fe80::/10`, `::1`).
- Cap response `MAX_RESPONSE_BYTES` via reader + `FETCH_TIMEOUT_MS` — sudah
  benar, pertahankan.
- Route sudah V2 (`withErrorMapping`, Zod-ish manual, `AuthorizationError`).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Unit | `pnpm test:unit -- tests/unit/infrastructure/fetch/url-ssrf-guard.test.ts` | pass |
| Type check / lint | `pnpm type-check` · `pnpm lint` | exit 0 |

## Scope

**In scope**:
- Buat `src/infrastructure/fetch/url-ssrf-guard.ts`
- `src/app/api/v1/bahan/fetch-metadata/route.ts`
- Buat `tests/unit/infrastructure/fetch/url-ssrf-guard.test.ts`

**Out of scope**:
- Rute lain (satu-satunya server-side fetch ke URL user di repo — verifikasi:
  `rg -n "fetch\(" src/app src/infrastructure | rg -v "fetch-metadata|api-client"`).
- Perubahan bentuk respons sukses `ok(metadata)`.
- Pin IP permanen via dispatcher kustom (dianggap over-engineering untuk
  link-preview; dicatat sebagai hardening lanjutan bila dibutuhkan).

## Git workflow

Branch `fix/004-ssrf-guard`; commit `fix(bahan): tolak IP literal dan validasi redirect hop pada fetch-metadata`. Tidak push.

## Steps

### Step 1: Ekstrak guard ke modul yang testable

Buat `src/infrastructure/fetch/url-ssrf-guard.ts` berisi (signature disarankan):

```ts
import dns from 'node:dns/promises';
import net from 'node:net';

/**
 * Validasi bahwa semua alamat yang di-resolve dari hostname URL bersifat
 * publik. Melempar Error bila: hostname adalah IP literal (v4/v6 apa pun —
 * fail-closed, karena keputusan allowlist per-IP bukan scope link preview),
 * tidak bisa di-resolve, atau salah satu alamat private/loopback/link-local.
 */
export async function assertPublicHostname(hostname: string): Promise<void>

/** Pindahkan isPrivateIp ke sini (atau impor bila sudah di modul lain). */
export function isPrivateIp(addr: string): boolean
```

Implementasi:
- `net.isIP(hostname) !== 0` → tolak langsung (IP literal tidak diizinkan).
- `const addresses = await dns.lookup(hostname, { all: true })` — lookup
  (bukan resolve) mengembalikan error untuk hostname invalid dan meng-cover
  literal; daftar kosong/error → tolak (fail-closed — UBAH perilaku lama
  "biarkan fetch gagal alami" menjadi tolak eksplisit).
- Semua `addresses.map(a => a.address)` harus lolos `!isPrivateIp`.
- Normalisasi: hostname dibuang bracket `[::1]` → `net.isIP` menangani v6
  tanpa bracket; strip bracket sebelum cek.

### Step 2: Rewrite fetch dengan redirect manual

Di route, ganti blok resolve+fetch:
1. `await assertPublicHostname(parsed.hostname)` — sebelum fetch pertama.
2. Loop hop (maks `MAX_REDIRECTS`, default 3):
   - `fetch(url, { signal, redirect: 'manual', headers })`.
   - Bila status 3xx dan ada `location`: resolve `new URL(location, url)`,
     hanya izinkan `http:`/`https:`, `await assertPublicHostname(next.hostname)`,
     lanjut hop berikutnya.
   - Non-3xx → selesaikan (cap bytes reader seperti sekarang).
3. Hapus opsi `follow` + `@ts-expect-error`-nya.

Pertahankan: `AuthorizationError('Akses ke alamat jaringan internal tidak diizinkan')`
sebagai pesan tolak (kontrak error sudah ada), timeout AbortController,
`MAX_RESPONSE_BYTES`.

**Verify**: `pnpm type-check` exit 0; `rg -n "ts-expect-error|follow:" src/app/api/v1/bahan/fetch-metadata/route.ts` → kosong.

### Step 3: Test

`tests/unit/infrastructure/fetch/url-ssrf-guard.test.ts` — mock `node:dns/promises`
(`vi.mock`) dan `node:net` TIDAK perlu (murni):
1. `assertPublicHostname('127.0.0.1')` / `'10.0.0.5'` / `'169.254.169.254'`
   / `'[::1]'`-style v6 literal → melempar.
2. Hostname valid resolving ke private (`lookup` → `[{address:'192.168.1.5'}]`)
   → melempar.
3. Hostname resolving ke publik → resolve tanpa melempar.
4. `lookup` error (NXDOMAIN) → melempar (fail-closed).
5. `isPrivateIp` tabel: private true untuk RFC1918/loopback/link-local/CGNAT/
   v6 private; false untuk `8.8.8.8`, `1.1.1.1`.

Untuk route redirect: test ringan via `vi.stubGlobal('fetch', ...)` di file
test route (opsional bila effort — minimal guard unit + type-check + review
manual). Bila ditulis: fetch pertama mengembalikan 302 → `Location: http://127.0.0.1/`
→ handler mengembalikan error AuthorizationError (403 via map), fetch kedua
tidak pernah dipanggil ke IP private.

## Test plan

Step 3. Verifikasi akhir: `pnpm test:unit` hijau keseluruhan.

## Done criteria

- [ ] `pnpm test:unit` hijau; `pnpm type-check` + `pnpm lint` exit 0
- [ ] `rg -n "redirect: 'follow'|follow:" src/app/api/v1/bahan/fetch-metadata/route.ts` kosong
- [ ] Guard terpisah di `src/infrastructure/fetch/url-ssrf-guard.ts` dan di-test
- [ ] `plans/README.md` diperbarui

## STOP conditions

- Ekstraksi `isPrivateIp` merusak import lain (`rg -n "isPrivateIp" src/` untuk
  pemakaian lama) yang tidak bisa dipindah tanpa menyentuh file luar scope — laporkan.
- Implementasi redirect loop mengubah bentuk error sukses/kegagalan yang
  dikonsumsi UI (bahan page memakai `useFetchBahanMetadata`) — laporkan
  perbedaan respons sebelum menyelesaikan.

## Maintenance notes

- Situs yang me-redirect ke host dengan IP private (mis. beberapa SSO) akan
  gagal preview — oleh desain. Catat di runbook bila keluhan masuk.
- Hardening lanjutan yang DITUNDA: pin IP hasil resolusi ke koneksi
  (anti-rebinding penuh) via `undici.Agent` custom — hanya bila ancaman
  rebinding dianggap nyata di lingkungan deploy.
- Reviewer: pastikan tidak ada jalur fetch lain di server yang menerima URL
  user (grep di Step scope).
