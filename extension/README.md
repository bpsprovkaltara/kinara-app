# Kinara KIPAPP Bridge (Ekstensi Chromium MV3)

Ekstensi peramban *headless* untuk menjembatani Web Kinara dengan KIPAPP BPS.

## Batas Keamanan

- Tidak memiliki popup atau antarmuka sendiri; seluruh kendali berada di Web Kinara.
- Hanya meminta `host_permissions` ke domain KIPAPP (`https://kipapp.bps.go.id/*`) dan `externally_connectable` dari origin Web Kinara.
- Tidak pernah menyimpan kredensial SSO, tidak menyentuh cookie/token Kinara, dan tidak memanggil API Kinara.

## Pengemasan (Chrome Web Store Unlisted)

Jalankan dari akar repositori:

```bash
bun run extension:package
```

Hasil paket siap unggah tersedia di `extension/dist/kinara-kipapp-bridge-v0.1.0.zip`.
