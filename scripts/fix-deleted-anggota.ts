/**
 * Daftar riwayat keanggotaan tim dan buat keanggotaan BARU bagi pegawai yang
 * kembali ke tim. Menggantikan skrip lama yang memulihkan (restore) atau
 * menghapus permanen (delete) baris soft-deleted — kedua aksi itu sudah
 * dihapus: riwayat tidak pernah diubah atau dihapus (ADR 0003 butir 7).
 *
 *   list                              daftar riwayat, read-only (bawaan)
 *   rejoin <anggotaTimId>             preflight read-only untuk SATU id riwayat
 *   rejoin <anggotaTimId> --confirm   buat keanggotaan baru (isKetua=false)
 *                                     lewat pintu tulis terdaftar + entri TAMBAH
 *
 * Run: bun run db:fix-deleted-anggota -- [list | rejoin <id> [--confirm]]
 *      bun scripts/fix-deleted-anggota.ts [list | rejoin <id> [--confirm]]
 *
 * Logika ada di `scripts/lib/anggota-tim-cli.ts`.
 */
import { runFixDeletedAnggota } from './lib/anggota-tim-cli';

runFixDeletedAnggota(process.argv.slice(2)).then((code) => process.exit(code));
