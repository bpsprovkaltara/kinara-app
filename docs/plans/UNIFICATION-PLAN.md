# Rencana Penyeragaman Arsitektur — Kinara

> Dokumen mandiri. Bagian dari upaya menyeragamkan arsitektur tiga proyek
> (kinara, suaraku, menara). Untuk kinara, dua perubahan tersisa: (1) menyatukan
> gaya pelaporan kegagalan use case ke pure `Result`, (2) memensiunkan
> `check-authorization.ts` ke `application/policies/`.

## Context

Kinara sudah seragam dengan suaraku/menara pada: layering Clean Architecture
(`core → infrastructure → application → interface-adapters → app`), hierarki
error di `src/core/errors/domain-error.ts` (`DomainError` + `ValidationError` /
`AuthorizationError` / `NotFoundError` / `ConflictError`, masing-masing `.code`
stabil) yang di-re-export oleh `src/application/errors/`, composition root +
resolver di `src/application/composition/`, `withErrorMapping` + `mapErrorToHttp`
+ helper `ok`/`created` di `src/interface-adapters/http/`, repo Prisma
constructor-injected, dan vitest (204 tests / 39 file).

Dua hal masih menyimpang dari standar:

1. **Gaya gagal use case campur.** Dari ~100 file di `src/core/use-cases/**`,
   sebagian besar mengembalikan `{ success: boolean, error?: string, ...data }`,
   sebagian hybrid (`Result & { success, error }`), sebagian sudah pure
   `Result<T, E>`. Target standar (keputusan): **pure `Result<T, DomainError>`**
   + `unwrap()` di boundary HTTP (gaya suaraku).
2. **`src/shared/utils/check-authorization.ts`** ditandai `@deprecated`, masih
   diimpor 35 file. Logikanya tumpang tindih dengan `src/application/policies/`.

Acuan kanonik: `suaraku/src/shared-kernel/result.ts` dan
`suaraku/src/interface-adapters/http/unwrap.ts`.

---

## Phase 0 — Selaraskan shared-kernel (~1 jam)

`src/shared-kernel/result.ts` saat ini minimal (hanya `Result`, `ok`, `err`).
Ganti dengan versi superset (tambah named types `Ok`/`Err` + guard `isOk`/`isErr`)
agar identik dengan suaraku. **Non-breaking** — caller lama tetap kompatibel.

```ts
// src/shared-kernel/result.ts
export type Ok<T> = { readonly ok: true; readonly value: T };
export type Err<E> = { readonly ok: false; readonly error: E };
export type Result<T, E> = Ok<T> | Err<E>;

export function ok<T>(value: T): Ok<T> { return { ok: true, value }; }
export function err<E>(error: E): Err<E> { return { ok: false, error }; }
export function isOk<T, E>(r: Result<T, E>): r is Ok<T> { return r.ok; }
export function isErr<T, E>(r: Result<T, E>): r is Err<E> { return !r.ok; }
```

Tambah `src/interface-adapters/http/unwrap.ts` (belum ada):

```ts
import type { AppError } from "@/application/errors/AppError";
import type { Result } from "@/shared-kernel/result";

/** Jembatani Result use case ke wrapper HTTP throw-based:
 *  sukses → value, gagal → throw error agar dipetakan withErrorMapping. */
export function unwrap<T>(result: Result<T, AppError>): T {
  if (!result.ok) throw result.error;
  return result.value;
}
```

Gate: `npm run type-check`. Commit: `chore: align shared-kernel result + http unwrap`.

---

## Phase 2 — 72+ use case → pure Result (pekerjaan terbesar, ~3–4 hari)

### Resep konversi per file

**Use case** — ganti return shape:

```ts
// SEBELUM
async execute(input): Promise<{ success: boolean; error?: string; tim?: Tim }> {
  if (bad) return { success: false, error: "Nama wajib diisi" };
  return { success: true, tim };
}
// SESUDAH
async execute(input): Promise<Result<Tim, DomainError>> {
  if (bad) return err(new ValidationError("Nama wajib diisi"));
  return ok(tim);
}
```

Pemilihan kelas error per string kegagalan (satu-satunya judgment call):
- pesan validasi umum → `ValidationError`
- mengandung "tidak ditemukan" → `NotFoundError`
- penolakan akses / "tidak berhak" → `AuthorizationError`
- "sudah ada" / duplikat → `ConflictError`

**Route** — kedua pola lama menyatu jadi `unwrap`:

```ts
// SEBELUM: if (!result.success) throw new ValidationError(result.error ?? '...')
// SEBELUM: if (!result.ok) throw result.error
// SESUDAH:
const tim = unwrap(await resolveCreateTimUseCase().execute(input));
return created(tim.toJSON());
```

**Test** — ganti asersi:

```ts
// SEBELUM: expect(result.success).toBe(false)
// SESUDAH:
expect(result.ok).toBe(false);
if (!result.ok) expect(result.error).toBeInstanceOf(ValidationError);
// akses data: result.tim → result.value  (saat result.ok === true)
```

**File hybrid** (`Result & { success, error }`): hapus field mirror
`success`/`error`, sisakan `Result` murni; perbaiki konsumen yang masih baca
`.success`.

### Inventori per domain (file pakai `success:` / total)

| Domain | success: / total | Catatan |
|---|---|---|
| unit-kerja | 2/2 | warm-up |
| pegawai | 5/5 | warm-up |
| kategori-pekerjaan | 1/1 | warm-up |
| jabatan | 5/5 | warm-up |
| wilayah | 5/5 | warm-up (kalau dipakai route) |
| tim | 9/9 | struktur org |
| iku | 5/10 | struktur org (5 sudah pure — cleanup hybrid) |
| proyek | 5/5 | rantai perencanaan |
| rk-ketua | 5/5 | rantai perencanaan |
| rk-anggota | 7/7 | rantai perencanaan |
| aktivitas | 12/13 | rantai aktivitas |
| kegiatan | 7/7 | rantai aktivitas |
| aktivitas-lampiran | 4/4 | rantai aktivitas |
| siklus-penugasan | 7/7 | rantai aktivitas |
| penugasan-target | 0/6 | sudah pure — verifikasi konsumen saja |
| bahan | 5/5 | mandiri |
| laporan-bulanan | 4/4 | rantai aktivitas |

Konsumen: ~62 file route di `src/app/api/v1` cek `result.success`/`!result.ok`;
15 file test menyentuh `.success`. Tidak ada server action (0 `"use server"`).

### Batch berurutan (tiap batch wajib hijau mandiri: tsc + eslint + 204 tests)

1. **Warm-up** — unit-kerja, pegawai, jabatan, kategori-pekerjaan, wilayah (~18 file)
2. **Struktur organisasi** — tim, iku (cleanup hybrid) (~14 file)
3. **Rantai perencanaan** — proyek, rk-ketua, rk-anggota (~17 file; saling
   referensi, kerjakan bersama)
4. **Rantai aktivitas** — aktivitas, kegiatan, aktivitas-lampiran,
   siklus-penugasan, penugasan-target, laporan-bulanan, bahan
5. **Sweep** — grep gate akhir

Alur per batch: konversi use case → update route (`grep -rln "resolve<Domain>"
src/app/api/v1`) → update test domain (`tests/`) → gate.

Otomatisasi: sisi route & test **regex-able** (sed/ts-morph) — pola
`if (!result.success) throw ... result.error` → `unwrap(...)` dan rename
`.success` → `.ok`. Sisi use case manual mengikuti resep (~5 menit/file; codemod
penuh tak sebanding karena pemilihan kelas error tidak mekanis).

Commit per batch: `refactor(<domains>): pure Result use cases + unwrap routes`.

### Grep gates (Phase 2 selesai)

```bash
# tidak boleh ada shape result lama di core/route/test
grep -rn "success:" src/core/use-cases          # → kosong
grep -rn "result.success\|!result.ok" src/app/api  # → kosong (semua via unwrap)
# kebocoran ke komponen (cek SEBELUM mulai tiap batch, bukan sesudah)
grep -rn "\.success" src --include="*.tsx"       # → kosong
```

---

## Phase 3 — Pensiunkan check-authorization (~1 hari, setelah Phase 2)

Tujuan akhir: hapus `src/shared/utils/check-authorization.ts` (35 pengimpor).
`src/application/policies/` adalah source of truth; `check-authorization` hanya
wrapper deprecated yang men-delegasi.

| Fungsi (jumlah pakai) | Tujuan |
|---|---|
| `getPegawaiIdFromSession` (79) | Baru `src/interface-adapters/http/session.ts` — ekspor apa adanya **plus** `requirePegawaiId(session)` yang throw `AuthorizationError`. Call site `const id = ...; if (!id) return 401` menyusut jadi 1 baris di bawah `withErrorMapping`. |
| `canAccessAktivitas` (17) | Hapus — caller panggil `evaluateAktivitasAccessPolicy(prisma, pegawaiId, id)` langsung; baca `decision.allowed`, `decision.context?.isOwner/isKetua`. |
| `canAccessRKAnggota` | Hapus — caller panggil `evaluateRKAnggotaAccessPolicy` langsung. |
| `isKetuaTim` (10), `getTimIdFromRKAnggota` (2), `getTimIdFromAktivitas` (2) | Baru `src/application/policies/team-membership.ts` (helper policy). Cek call site dulu — `getTimId*` mungkin bisa non-exported bila hanya dipakai internal. |
| `getAccessibleRKAnggotaIds` | Pindah verbatim sebagai `listAccessibleRKAnggotaIds` ke `access-rk-anggota-policy.ts` (data-scoping policy). |

### Sub-phase (gate + commit per sub-phase)

- **3a** Buat `session.ts`, switch 34 file route ke import baru.
  Commit: `refactor(auth): extract session helper to interface-adapters/http`.
- **3b** Caller `canAccess*` → policy langsung (rename field `canAccess`→`allowed`,
  mekanis, tanpa edit logika). Commit: `refactor(authz): call access policies directly`.
- **3c** Pindah team helpers + scope function.
  Commit: `refactor(policies): consolidate team-membership + rk-anggota scope`.
- **3d** Hapus `check-authorization.ts`. Grep gate `grep -rn "check-authorization"
  src` kosong. Commit: `refactor(authz): remove deprecated check-authorization`.

---

## Phase 5 — Docs (~0.5 hari)

Update `CLAUDE.md`, `AGENTS.md` bila ada, `docs/architecture.md`, dan ADR di
`docs/decisions/`:
- "Use case mengembalikan `Promise<Result<T, DomainError>>`; tidak pernah throw
  untuk kegagalan terduga; route memanggil `unwrap()` di bawah `withErrorMapping`."
- Hapus referensi `check-authorization`; dokumentasikan
  `interface-adapters/http/session.ts` + policy helpers.

Commit: `docs: document Result convention and authz consolidation`.

---

## Urutan & estimasi

| # | Phase | Estimasi |
|---|---|---|
| 1 | 0 shared-kernel | 1 jam |
| 2 | 2 Result batch 1–5 | 3–4 hari |
| 3 | 3 check-authorization | 1 hari |
| 4 | 5 docs | 0.5 hari |

Gate tiap commit: `npm run type-check && npm run lint && npx vitest run`.
**Kinara wajib tetap 204 tests pass sepanjang proses.**

## Risiko

1. **Batch 3 & 4 saling tergantung** — proyek/rk-* bersama; aktivitas/kegiatan/
   siklus-penugasan bersama. Jangan pecah lintas batch.
2. **Kebocoran shape `.success` ke `.tsx`** — grep sebelum mulai tiap batch.
3. **Rename `canAccess` → `allowed`** di 3b — jaga mekanis, tanpa edit logika di
   commit yang sama agar mudah di-review.
4. **`getAccessibleRKAnggotaIds`** menyimpan logika scope penting — pindah verbatim,
   uji lewat test integrasi yang sudah ada.
