# registry-ui

Primitif UI Kinara (`src/presentation/components/registry-ui/`) adalah salinan registry shadcn `@bps` (`https://design.kaltarastats.id/r/{name}.json`). Salinan tidak disunting di Kinara; perbaikan dilakukan di repo `bpsprovkaltara/design-system`, lalu ditarik ulang.

## Menambah atau memperbarui primitif

```bash
bunx shadcn@4.22.1 add @bps/<nama> [@bps/<nama> ...] --yes --overwrite
rm -f src/shared/lib/utils.ts   # artefak shadcn, tidak dipakai (utils ada di src/shared/utils/cn.ts)
bun run registry:check          # harus lolos sebelum commit
```

- Alias `ui` di `components.json` mengarah ke `registry-ui`. Komponen khusus Kinara ditaruh di luar folder itu (mis. `components/ui/`, `components/shared/`).
- `button-variants.ts` ikut item `button`; nama item = nama berkas.
- Pemanggil memakai impor `@/presentation/components/registry-ui/<nama>`.
- Item bertipe pola (`registry:component`: `section-card`, `data-table-card`, `filter-chips`, `section-tabs`, `empty-state`, `page-skeleton`) mendarat di `src/presentation/components/patterns/`. Aturannya sama dengan `registry-ui`: tidak disunting, diperiksa `registry:check`.
- Pembungkus khas Kinara di `components/shared/` boleh menyusun pola registry, mis. `shared/empty-state.tsx` mempertahankan prop `icon` dan `action` (ReactNode) di atas `patterns/empty-state`.

## Sebelum memigrasi primitif lokal

Bandingkan props dan nilai default primitif lama dengan versi registry (`curl -s https://design.kaltarastats.id/r/<nama>.json`). Selisih perilaku diperbaiki di registry (PR ke design-system, deploy, tarik ulang), bukan di salinan dan bukan dengan menambal pemanggil. Pemanggil hanya menyesuaikan nama prop dan memilih opsi yang sudah disediakan registry.

## Primitif yang tidak ada di registry

Satu item gagal membuat seluruh `add` multi-item gagal (`Unexpected token '<'`: registry mengembalikan HTML). Primitif seperti itu tetap lokal di `components/ui/`, dan dilaporkan sebagai issue di design-system (contoh: `form-error`, bpsprovkaltara/design-system#47).

## registry:check

`bun run registry:check` (`scripts/registry-check.sh`) menarik ulang semua item di `registry-ui` dan `patterns`, membandingkannya dengan git, lalu memulihkan pohon kerja. Keluar 0 bila identik, 1 bila ada selisih, 2 bila `registry-ui`/`patterns`/`package.json`/`bun.lock` punya perubahan yang belum di-commit. CI menjalankannya hanya pada PR yang mengubah `registry-ui` atau `patterns`, karena registry bisa maju sendiri; butuh akses jaringan ke design.kaltarastats.id.
