# registry-ui

Primitif UI Kinara (`src/presentation/components/registry-ui/`) adalah salinan registry shadcn `@bps` (`https://design.kaltarastats.id/r/{name}.json`). Salinan tidak disunting di Kinara; perbaikan dilakukan di repo `bpsprovkaltara/design-system`, lalu ditarik ulang.

## Menambah atau memperbarui primitif

```bash
node scripts/bps-ui.mjs status   # salinan yang tertinggal, disunting, atau fork (butuh jaringan)
node scripts/bps-ui.mjs update   # tarik semua item yang tertinggal
bun run registry:check           # harus lolos sebelum commit
```

- Item baru: `node scripts/bps-ui.mjs update <nama>`; perintah ini juga berlaku untuk item yang belum tercatat di lock, termasuk dependensi registry-nya.
- `update` tidak menimpa salinan yang disunting. Untuk membuang suntingan dan kembali ke versi registry: `node scripts/bps-ui.mjs update <nama> --overwrite`.
- Paket npm tidak dipasang otomatis. Baris `dependensi belum ada` atau `versi mayor berbeda` harus ditindaklanjuti sebelum commit.
- Alias `ui` di `components.json` mengarah ke `registry-ui`. Komponen khusus Kinara ditaruh di luar folder itu (mis. `components/ui/`, `components/shared/`).
- `button-variants.ts` ikut item `button`; nama item = nama berkas.
- Pemanggil memakai impor `@/presentation/components/registry-ui/<nama>`.
- Item bertipe pola (`registry:component`: `section-card`, `data-table-card`, `filter-chips`, `section-tabs`, `empty-state`, `page-skeleton`) mendarat di `src/presentation/components/patterns/`. Aturannya sama dengan `registry-ui`: tidak disunting, diperiksa `registry:check`.
- Implementasi `cn` adalah item `utils` (`src/shared/lib/utils.ts`); `src/shared/utils/cn.ts` hanya mengekspor ulang.
- Pembungkus khas Kinara di `components/shared/` boleh menyusun pola registry, mis. `shared/empty-state.tsx` mempertahankan prop `icon` dan `action` (ReactNode) di atas `patterns/empty-state`.

## Sebelum memigrasi primitif lokal

Bandingkan props dan nilai default primitif lama dengan versi registry (`curl -s https://design.kaltarastats.id/r/<nama>.json`). Selisih perilaku diperbaiki di registry (PR ke design-system, deploy, tarik ulang), bukan di salinan dan bukan dengan menambal pemanggil. Pemanggil hanya menyesuaikan nama prop dan memilih opsi yang sudah disediakan registry.

## Primitif yang tidak ada di registry

Nama yang tidak ada di registry ditolak dengan pesan `item "<nama>" tidak ada di registry`, tanpa mengubah berkas apa pun. Primitif seperti itu tetap lokal di `components/ui/`, dan dilaporkan sebagai issue di design-system.

## bps-ui.lock.json dan registry:check

`bps-ui.lock.json` mencatat hash setiap item yang disalin dan di-commit bersama salinannya. `bun run registry:check` (`node scripts/bps-ui.mjs check`) membandingkan berkas dengan catatan itu: keluar 0 bila utuh, 1 bila ada salinan yang disunting atau hilang, 2 bila lock belum ada. Tidak butuh jaringan; CI menjalankannya di setiap run. Registry yang maju sendiri tidak menggagalkan `check`; lihat dengan `status`.

Entri `forked` di lock (`"<nama>": "<alasan dan tautan issue>"`) menandai item yang sengaja berbeda dari registry: `check` tidak memeriksanya dan `update` melewatinya.
