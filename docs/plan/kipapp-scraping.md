# Rencana integrasi KIPApp

> Dokumen ini sengaja tidak menyimpan credential. Bearer token, session cookie,
> dan header autentikasi harus berasal dari environment lokal yang diabaikan Git.

## Konfigurasi lokal

Gunakan placeholder berikut pada contoh atau request fixture. Jangan menggantinya
dengan nilai nyata di file tracked.

```dotenv
KIPAPP_BASE_URL=https://<kipapp-host>
KIPAPP_BEARER_TOKEN=<rotated-bearer-token>
KIPAPP_SESSION_COOKIE=<rotated-session-cookie>
```

```http
Authorization: Bearer <KIPAPP_BEARER_TOKEN>
Cookie: <KIPAPP_SESSION_COOKIE>
```

## Batas keamanan

- Credential yang pernah ada pada versi tracked dokumen ini harus dirotasi oleh
  pemilik sistem. Repository history tidak ditulis ulang oleh pekerjaan ini.
- Jangan mencetak header autentikasi ke log, snapshot test, atau error response.
- Simpan credential hanya dalam secret manager atau `.env.local` yang diabaikan.
- Gunakan akun integrasi dengan scope minimum dan expiry sesingkat mungkin.

## Alur validasi

1. Validasi konektivitas dan schema response menggunakan akun integrasi terbatas.
2. Simpan fixture yang sudah dianonimkan; hapus cookie, token, NIP, dan data pribadi.
3. Jalankan parser/import terhadap fixture sebelum mengakses endpoint nyata.
4. Catat waktu import, jumlah record, dan error generik tanpa menyimpan payload rahasia.
