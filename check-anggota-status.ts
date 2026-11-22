/**
 * Periksa satu keanggotaan tim (id wajib lewat argumen — tidak ada ID bawaan)
 * dan, bila sudah berakhir, buat keanggotaan BARU. Aksi lama "restore" dan
 * "delete" (pulihkan / hapus permanen baris riwayat) sudah dihapus.
 *
 *   bun check-anggota-status.ts <anggotaTimId>                   inspeksi read-only
 *   bun check-anggota-status.ts <anggotaTimId> rejoin            preflight read-only
 *   bun check-anggota-status.ts <anggotaTimId> rejoin --confirm  buat keanggotaan baru
 *
 * File ini hanya pintu masuk tipis; logika dan klien Prisma ada di
 * `scripts/lib/anggota-tim-cli.ts` (klien Prisma baru hanya boleh dibuat di
 * `prisma/` dan `scripts/`, AGENTS.md).
 */
import { runCheckAnggotaStatus } from './scripts/lib/anggota-tim-cli';

runCheckAnggotaStatus(process.argv.slice(2)).then((code) => process.exit(code));
