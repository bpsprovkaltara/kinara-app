-- Entri perubahan level TIM di feed changes Sync API (issue #58): ubah
-- nama/unit kerja/periode, atau hapus tim, dicatat sebagai satu entri per
-- keanggotaan AKTIF tim itu (bukan reuse nilai enum existing — berbeda
-- semantik dari TAMBAH/KELUAR/UBAH_PERAN/UBAH_STATUS yang selalu tentang
-- SATU baris AnggotaTim, bukan tim induknya). PostgreSQL 16 mengizinkan
-- ALTER TYPE ... ADD VALUE di dalam transaksi (sejak PG12), jadi migration
-- ini aman sebagai satu batch, sama seperti precedent
-- 20261117090000_anggota_tim_status_lapangan.
ALTER TYPE "SyncTimMembershipChangeType" ADD VALUE 'TIM_DIUBAH';
ALTER TYPE "SyncTimMembershipChangeType" ADD VALUE 'TIM_DIHAPUS';
