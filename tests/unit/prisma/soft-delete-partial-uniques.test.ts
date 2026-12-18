/**
 * Dokumentasi perilaku: partial unique index menolak duplikat baris aktif.
 * Tes ini memverifikasi semantik SQL yang diharapkan (bukan menjalankan migrasi).
 */
import { describe, expect, it } from 'bun:test';
import fs from 'fs';
import path from 'path';

describe('soft-delete partial unique migration', () => {
  const sqlPath = path.resolve(
    __dirname,
    '../../../prisma/migrations/20260718120000_soft_delete_partial_uniques/migration.sql',
  );
  const sql = fs.readFileSync(sqlPath, 'utf8');

  it('drops ineffective deleted_at unique indexes', () => {
    expect(sql).toContain('DROP INDEX IF EXISTS "iku_periode_id_unit_kerja_id_code_deleted_at_key"');
    expect(sql).toContain('DROP INDEX IF EXISTS "anggota_tim_tim_id_pegawai_id_deleted_at_key"');
    expect(sql).toContain('DROP INDEX IF EXISTS "aktivitas_rk_anggota_id_kegiatan_id_code_deleted_at_key"');
  });

  it('creates partial unique indexes WHERE deleted_at IS NULL', () => {
    expect(sql).toMatch(/CREATE UNIQUE INDEX "iku_periode_unit_code_active_key"[\s\S]*WHERE "deleted_at" IS NULL/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX "anggota_tim_tim_id_pegawai_id_active_key"[\s\S]*WHERE "deleted_at" IS NULL/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX "proyek_rk_ketua_id_code_active_key"[\s\S]*WHERE "deleted_at" IS NULL/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX "laporan_bulanan_scope_period_active_key"[\s\S]*WHERE "deleted_at" IS NULL/);
  });
});
