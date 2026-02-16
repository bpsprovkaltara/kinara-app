# Testing Guide: Remove Member dari Tim

## Perbaikan yang Sudah Dilakukan

1. ✅ **Route Handler** - Tambah logging dan better error handling
2. ✅ **Use Case** - Tambah logging untuk debugging
3. ✅ **Repository** - Tambah logging di findById dan softDelete
4. ✅ **Component** - Tambah error handling dan auto-close dialog
5. ✅ **RemoveMemberDialog** - Sudah ada confirmation checkbox

## Cara Test Fitur Remove Member

### 1. Via Browser (Recommended)

1. **Login ke aplikasi**
   ```
   http://localhost:3000/login
   
   Credentials:
   - Email: admin@example.com
   - Password: Admin123!
   ```

2. **Buka halaman Tim**
   ```
   http://localhost:3000/tim
   ```

3. **Lihat console logs**
   - Buka DevTools (F12)
   - Tab Console
   - Network tab untuk lihat request/response

4. **Test Remove Member**
   - Pilih tim yang memiliki anggota
   - Klik "Kelola Anggota Tim" atau expand detail tim
   - Klik tombol remove (❌) di salah satu anggota
   - **PENTING**: Centang checkbox "Saya memahami konsekuensi..."
   - Klik "Keluarkan dari Tim"

5. **Perhatikan Logs di Console**
   Anda akan melihat log seperti ini jika berhasil:
   ```
   [DELETE anggota] Attempting to remove: { timId: 'xxx', anggotaId: 'yyy', user: 'admin@example.com' }
   [PrismaAnggotaTimRepository] findById: yyy
   [PrismaAnggotaTimRepository] findById result: found
   [RemoveAnggotaTimUseCase] Finding anggota: yyy
   [RemoveAnggotaTimUseCase] Soft deleting anggota: yyy
   [PrismaAnggotaTimRepository] softDelete: yyy
   [PrismaAnggotaTimRepository] softDelete success: yyy
   [RemoveAnggotaTimUseCase] Successfully removed anggota: yyy
   [DELETE anggota] Success - anggota removed: yyy
   ```

### 2. Via API Testing (Postman/curl)

**Step 1: Get Session Cookie**
```bash
curl -X POST http://localhost:3000/api/auth/signin/credentials \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Admin123!"}' \
  -c cookies.txt
```

**Step 2: Get Tim List**
```bash
curl -X GET http://localhost:3000/api/v1/tim \
  -b cookies.txt
```

**Step 3: Get Anggota List**
```bash
# Replace {TIM_ID} with actual tim ID from step 2
curl -X GET http://localhost:3000/api/v1/tim/{TIM_ID}/anggota \
  -b cookies.txt
```

**Step 4: Remove Anggota**
```bash
# Replace {TIM_ID} and {ANGGOTA_ID} with actual IDs
curl -X DELETE http://localhost:3000/api/v1/tim/{TIM_ID}/anggota/{ANGGOTA_ID} \
  -b cookies.txt \
  -H "Content-Type: application/json"
```

Expected response:
```json
{
  "success": true,
  "data": null
}
```

### 3. Via Database (Verification)

Check database langsung untuk memastikan soft delete berjalan:

```bash
npm run db:studio
```

Atau via SQL:
```sql
-- Check anggota yang di-soft delete
SELECT id, tim_id, pegawai_id, is_ketua, deleted_at 
FROM anggota_tim 
WHERE deleted_at IS NOT NULL;

-- Check anggota aktif di tim tertentu
SELECT id, tim_id, pegawai_id, is_ketua 
FROM anggota_tim 
WHERE tim_id = 'YOUR_TIM_ID' AND deleted_at IS NULL;
```

## Troubleshooting

### Issue 1: Button Remove Tidak Aktif
**Penyebab**: Checkbox konfirmasi belum dicentang
**Solusi**: Centang checkbox "Saya memahami konsekuensi..."

### Issue 2: Error "Anggota tim not found"
**Penyebab**: ID anggota salah atau sudah dihapus
**Solusi**: 
- Refresh halaman tim
- Cek di database apakah anggota masih ada (deletedAt IS NULL)

### Issue 3: Dialog Tidak Menutup Setelah Remove
**Penyebab**: Error terjadi tapi tidak terlihat
**Solusi**: 
- Cek console logs untuk error detail
- Cek Network tab di DevTools untuk response error

### Issue 4: List Anggota Tidak Update
**Penyebab**: React Query tidak re-fetch
**Solusi**: 
- Sudah diperbaiki dengan auto-refetch di handleRemoveMember
- Manual refresh: tutup dan buka kembali manage members dialog

## Expected Behavior

1. ✅ Click remove button → dialog konfirmasi muncul
2. ✅ Centang checkbox → tombol "Keluarkan dari Tim" aktif
3. ✅ Click button → loading state muncul
4. ✅ API request berhasil → dialog otomatis tertutup
5. ✅ List anggota ter-refresh otomatis
6. ✅ Anggota hilang dari list (deletedAt diset)
7. ✅ Anggota masih ada di database (soft delete)

## Next Steps Jika Masih Gagal

Jika masih gagal setelah perbaikan ini:

1. **Check console logs** untuk error message
2. **Check Network tab** untuk HTTP status dan response
3. **Check database** untuk memastikan data masih konsisten
4. **Try fresh database** dengan `npm run db:push` dan `npm run db:seed`
5. **Share error logs** dari console untuk debugging lebih lanjut

## Test Data

Seed data includes:
- 1 Tim dengan 2 anggota
- 1 Ketua (ketua@example.com)
- 1 Anggota (pegawai@example.com)

Anda bisa remove anggota manapun untuk test, dan bisa ditambahkan kembali nanti.
