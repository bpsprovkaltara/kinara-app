# ADR 0002: Result use cases and authz policy boundaries

Date: 2026-06-14
Status: Accepted

---

## Context

Kinara sebelumnya punya dua gaya pelaporan kegagalan use case:

- object legacy `{ success: boolean, error?: string, ...data }`
- `Result<T, E>` untuk sebagian use case baru

Route API juga masih memakai helper otorisasi bersama di `src/shared/utils/check-authorization.ts`, sehingga boundary `shared/`, `application/policies/`, dan `interface-adapters/http/` tidak tegas.

---

## Decision

Use case mengembalikan `Promise<Result<T, DomainError>>` murni.

- Kegagalan terduga di core dikembalikan dengan `err(new ValidationError/AuthorizationError/NotFoundError/ConflictError(...))`.
- Use case tidak menambahkan field mirror `success` atau `error` string.
- Route API memanggil `unwrap(await useCase.execute(...))` di bawah `withErrorMapping()`.
- `unwrap()` melempar `DomainError` agar `mapErrorToHttp()` menjadi satu tempat mapping HTTP.

Otorisasi dipusatkan sebagai berikut:

- `src/interface-adapters/http/session.ts` untuk mengambil/menuntut Pegawai ID dari session HTTP.
- `src/application/policies/*` untuk keputusan akses resource.
- `src/application/policies/team-membership.ts` untuk query helper keanggotaan tim.
- `src/shared/utils/check-authorization.ts` dihapus.

---

## Consequences

Easier:

- Kontrak use case seragam dan mudah dites.
- Route tidak perlu bercabang pada `result.success` / `result.ok`; boundary HTTP cukup memakai `unwrap()`.
- Error HTTP konsisten karena semua `DomainError` melewati `mapErrorToHttp()`.
- Policy authorization menjadi source of truth, bukan utility shared campuran.

Harder:

- Test use case harus membaca payload lewat `result.value` setelah memastikan `result.ok`.
- Route manual try/catch lama perlu diarahkan ke `mapErrorToHttp()` atau dibungkus `withErrorMapping()`.
