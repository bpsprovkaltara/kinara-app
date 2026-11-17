# Sync API tim

Konsumen (pertama-tama Menara) menarik keanggotaan tim Kinara dengan kunci API.
Token login web/mobile **tidak** diterima.

## Membuat klien

```bash
bun run sync:create-client -- --name menara --scope tim:read
```

Kunci tampil sekali dan disimpan sebagai hash SHA-256. Nama klien yang sudah ada ditolak.

## Snapshot

`GET /api/v1/sync/tim/keanggotaan/snapshot`

Header: `Authorization: Bearer knr_…`

Query:

- `limit` (1–200, bawaan 100)
- `after` (UUID keyset, opsional)
- `snapshotCursor` (wajib di halaman berikutnya; nilai dari halaman pertama)

Contoh payload: `tests/fixtures/sync/tim-keanggotaan-snapshot.example.json`.
Skema: `SyncTimMembershipSnapshotSchema`.

Keanggotaan yang dikembalikan adalah yang aktif pada waktu `snapshotCursor`
(`deletedAt` kosong, `tanggalMulai <= at`, dan `tanggalSelesai` kosong atau setelah `at`).

Tanpa kunci, kunci salah, dicabut, atau kedaluwarsa → 401.
Kunci tanpa cakupan `tim:read` → 403.
