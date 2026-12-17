/**
 * Uji penjaga: satu pintu tulis AnggotaTim (issue #58 AC3). AGENTS.md
 * mewajibkan invariant "satu pintu tulis" untuk keanggotaan tim —
 * `team-membership-writer.ts` adalah satu-satunya tempat yang boleh menulis
 * baris `anggota_tim` secara langsung (lewat Prisma), supaya setiap mutasi
 * selalu disertai pencatatan feed changes Sync API yang benar (issue #56).
 *
 * Uji ini memindai SELURUH `src/**\/*.ts` (bukan `prisma/seed.ts` — skrip
 * seed bootstrap sengaja di luar scope pintu tulis domain, lihat AGENTS.md
 * §Perintah) dan menggagalkan build bila ada penulisan `anggotaTim` langsung
 * di luar pintu tulis terdaftar, termasuk nested write lewat relasi
 * (`anggotaTim: { create: ... } }` pada model lain), bukan hanya accessor
 * titik — lihat `tests/utils/write-door-guard.ts`.
 */
import { describe, expect, it } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, relative, resolve } from 'path';
import {
  findModelWriteViolations,
  findRawSqlWriteViolations,
  listRootSourceFiles,
  listSourceFiles,
  scanForModelWriteViolations,
} from '../../utils/write-door-guard';

const SRC_ROOT = resolve(process.cwd(), 'src');
const REGISTERED_WRITE_DOOR = resolve(SRC_ROOT, 'application/services/team-membership-writer.ts');
const MODEL_ACCESSOR = 'anggotaTim';
/**
 * Semua field relasi ke AnggotaTim di `prisma/schema.prisma`:
 * `Pegawai.anggotaTim`, `Pegawai.anggotaTimStatusDiubah` (nama khas AnggotaTim),
 * dan `Tim.anggota` — nama `anggota` AMBIGU (juga dipakai `RKAnggota.anggota`
 * ke AnggotaRKAnggota), jadi hanya dihitung bila berada di dalam penulisan Tim.
 */
const RELATION_FIELD = ['anggotaTim', 'anggotaTimStatusDiubah'];
const SCOPED_RELATIONS = [{ field: 'anggota', parentModelAccessor: 'tim' }];
/** Nama tabel ter-`@map` model AnggotaTim (`prisma/schema.prisma`) — dipakai deteksi raw SQL. */
const TABLE_NAME = 'anggota_tim';
const REPO_ROOT = process.cwd();
/**
 * Berkas operasional TERLACAK di luar `src/` yang ikut dipindai: file kode di
 * root repo (non-rekursif), `scripts/`, `scratch/`, dan `prisma/`. Root repo
 * sengaja non-rekursif — `src/`, `tests/`, `.claude/worktrees/` dan lainnya
 * punya aturan sendiri atau bukan milik repo ini.
 */
const OPERATIONAL_SCAN_DIRS = ['scripts', 'scratch', 'prisma'].map((dir) => resolve(REPO_ROOT, dir));
/**
 * `prisma/seed.ts` — skrip bootstrap data demo/dev (bukan jalur domain), sengaja di
 * luar pintu tulis; satu-satunya pengecualian yang BUKAN utang teknis.
 */
const BOOTSTRAP_EXEMPT_FILES = [resolve(REPO_ROOT, 'prisma/seed.ts')];
/**
 * Skrip ops legacy `check-anggota-status.ts` dan `scripts/fix-deleted-anggota.ts`
 * TIDAK lagi punya pengecualian: restore/hapus permanen dihapus, dan "kembali ke
 * tim" kini keanggotaan BARU lewat `PrismaAnggotaTimRepository.create` (pintu
 * tulis terdaftar + entri TAMBAH di transaksi yang sama). Satu-satunya
 * pengecualian tersisa adalah bootstrap `prisma/seed.ts`.
 */
const OPERATIONAL_ALLOWED_FILES = [...BOOTSTRAP_EXEMPT_FILES];
const LEGACY_SCRIPT_FILES = [
  resolve(REPO_ROOT, 'scripts/fix-deleted-anggota.ts'),
  resolve(REPO_ROOT, 'check-anggota-status.ts'),
];

function listOperationalFiles(): string[] {
  return [listRootSourceFiles(REPO_ROOT), ...OPERATIONAL_SCAN_DIRS.map((dir) => listSourceFiles(dir))].flat();
}

function scanOperational(allowedFiles: string[]) {
  return listOperationalFiles().flatMap((file) =>
    findModelWriteViolations(
      readFileSync(file, 'utf8'),
      file,
      MODEL_ACCESSOR,
      RELATION_FIELD,
      allowedFiles,
      TABLE_NAME,
      SCOPED_RELATIONS,
    ),
  );
}

describe('Pintu tulis AnggotaTim (issue #58 AC3)', () => {
  it('tidak ada penulisan anggotaTim langsung di src/ di luar team-membership-writer.ts', () => {
    const violations = scanForModelWriteViolations(
      SRC_ROOT,
      MODEL_ACCESSOR,
      RELATION_FIELD,
      [REGISTERED_WRITE_DOOR],
      // Juga pindai raw SQL yang memutasi tabel anggota_tim langsung (review
      // independen, issue #58 — lihat `findRawSqlWriteViolations`). Skrip
      // backfill (`tim-membership-change-backfill.ts`) memakai raw SQL
      // `SELECT ... FOR UPDATE` terhadap tabel ini — baca dengan lock, bukan
      // tulis, sengaja TIDAK tertangkap (tidak ada keyword mutasi), jadi
      // tidak perlu didaftarkan sebagai pengecualian.
      TABLE_NAME,
      SCOPED_RELATIONS,
    );
    expect(violations, JSON.stringify(violations, null, 2)).toHaveLength(0);
  });

  it('sanity: pintu tulis terdaftar memang menulis anggotaTim (guard tidak vakum/selalu lolos)', () => {
    const source = readFileSync(REGISTERED_WRITE_DOOR, 'utf8');
    const violations = findModelWriteViolations(source, REGISTERED_WRITE_DOOR, MODEL_ACCESSOR, RELATION_FIELD, []);
    expect(violations.length).toBeGreaterThan(0);
  });

  it('RED: mendeteksi penulisan langsung anggotaTim di file lain (negative path)', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-bypass-writer.ts');
    const fakeSource = 'await tx.anggotaTim.create({ data: { timId, pegawaiId } });';
    const violations = findModelWriteViolations(fakeSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatchObject({ file: fakeFile, line: 1 });
  });

  it('RED: mendeteksi nested write anggotaTim lewat relasi pada model lain', () => {
    const fakeFile = resolve(SRC_ROOT, 'infrastructure/database/services/fake-nested-writer.ts');
    const fakeSource = "await tx.pegawai.update({ data: { anggotaTim: { create: { timId } } } });";
    const violations = findModelWriteViolations(fakeSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations).toHaveLength(1);
  });

  it('tidak salah tangkap pembacaan (some/none/every/select/include) sebagai pelanggaran', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-safe-reader.ts');
    const fakeSource = [
      'where: { anggotaTim: { some: { pegawaiId } } } }',
      'include: { anggotaTim: { where: { deletedAt: null } } } }',
      // Model lain yang kebetulan juga punya field relasi bernama "anggota" (bukan
      // "anggotaTim") — mis. RKAnggota.anggota — tidak boleh tertangkap pola ini.
      'anggota: { create: { pegawaiId: targetMembership.pegawai.id } },',
    ].join('\n');
    const violations = findModelWriteViolations(fakeSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations).toHaveLength(0);
  });

  it('pelanggaran pada file pintu tulis terdaftar sendiri diabaikan (allowedFiles)', () => {
    const fakeSource = 'await tx.anggotaTim.create({ data: {} });';
    const violations = findModelWriteViolations(fakeSource, REGISTERED_WRITE_DOOR, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations).toHaveLength(0);
  });

  it('RED: mendeteksi nested write anggotaTim lewat relasi yang field dan verb-nya di baris BERBEDA (format Prettier wajar)', () => {
    // Review independen issue #58: pola single-line sebelumnya hanya menguji
    // `anggotaTim: { create: ... }` dalam SATU baris — pemformatan Prettier
    // yang wajar untuk objek nested justru memisahkan field relasi dan verb
    // ke baris berbeda. Guard harus tetap menangkap pola ini.
    const fakeFile = resolve(SRC_ROOT, 'infrastructure/database/services/fake-nested-multiline-writer.ts');
    const fakeSource = [
      'await tx.pegawai.update({',
      '  where: { id },',
      '  data: {',
      '    anggotaTim: {',
      '      create: { timId, pegawaiId },',
      '    },',
      '  },',
      '});',
    ].join('\n');
    const violations = findModelWriteViolations(fakeSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations.length).toBeGreaterThan(0);
  });

  it('tidak salah tangkap baca multiline (include/where anggotaTim yang field dan verb bacanya di baris berbeda)', () => {
    // Window multiline tidak boleh salah tangkap pola BACA yang terformat
    // menyebar baris — hanya verb TULIS (lihat WRITE_VERBS) yang relevan.
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-safe-multiline-reader.ts');
    const fakeSource = [
      'include: {',
      '  anggotaTim: {',
      '    where: { deletedAt: null },',
      '  },',
      '},',
    ].join('\n');
    const violations = findModelWriteViolations(fakeSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations).toHaveLength(0);
  });

  it('RED: mendeteksi penulisan verb createManyAndReturn/updateManyAndReturn (Prisma 6.x, review independen issue #58)', () => {
    // `createManyAndReturn(`/`updateManyAndReturn(` mengandung substring
    // "createMany"/"updateMany" tapi TIDAK diikuti langsung "(" (ada
    // "AndReturn" di antaranya) — alternation regex lama hanya mendaftar
    // "createMany"/"updateMany" sehingga verb ini luput tanpa disadari.
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-many-and-return-writer.ts');
    const createSource = 'await tx.anggotaTim.createManyAndReturn({ data: [{ timId, pegawaiId }] });';
    const updateSource = 'await tx.anggotaTim.updateManyAndReturn({ where: { timId }, data: { isKetua: false } });';
    expect(
      findModelWriteViolations(createSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [REGISTERED_WRITE_DOOR]),
    ).toHaveLength(1);
    expect(
      findModelWriteViolations(updateSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [REGISTERED_WRITE_DOOR]),
    ).toHaveLength(1);
  });

  it('RED: mendeteksi notasi bracket (tx[\'anggotaTim\'].create(...)), bukan hanya accessor titik (review independen, issue #58)', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-bracket-writer.ts');
    const singleQuote = "await tx['anggotaTim'].create({ data: { timId, pegawaiId } });";
    const doubleQuote = 'await tx["anggotaTim"].deleteMany({ where: { timId } });';
    expect(
      findModelWriteViolations(singleQuote, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [REGISTERED_WRITE_DOOR]),
    ).toHaveLength(1);
    expect(
      findModelWriteViolations(doubleQuote, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [REGISTERED_WRITE_DOOR]),
    ).toHaveLength(1);
  });

  it('RED: mendeteksi accessor titik yang dipecah antar-baris (dot-chain panjang, format Prettier wajar)', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-multiline-accessor-writer.ts');
    const fakeSource = ['await tx', '  .anggotaTim', '  .create({ data: { timId, pegawaiId } });'].join('\n');
    const violations = findModelWriteViolations(fakeSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations.length).toBeGreaterThan(0);
  });

  it('tidak salah tangkap baca multiline (include/where) saat accessor juga diuji lewat window', () => {
    // Window accessor baru (review independen, issue #58) tidak boleh salah
    // tangkap BACA yang dipisah antar-baris — hanya verb TULIS yang relevan.
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-safe-multiline-accessor-reader.ts');
    const fakeSource = ['const rows = await tx', '  .anggotaTim', '  .findMany({ where: { timId } });'].join('\n');
    const violations = findModelWriteViolations(fakeSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations).toHaveLength(0);
  });

  it.each([
    ['spasi sebelum kurung (accessor titik)', 'await tx.anggotaTim.create ({ data: { timId, pegawaiId } });'],
    ['tab sebelum kurung', 'await tx.anggotaTim.deleteMany\t({ where: { timId } });'],
    ['spasi sebelum kurung pada verb ...AndReturn', 'await tx.anggotaTim.updateManyAndReturn  ({ where: { timId }, data: {} });'],
    ['spasi sebelum kurung (notasi bracket)', "await tx['anggotaTim'].update ({ where: { id }, data: {} });"],
    ['alias destructuring', 'const { anggotaTim } = tx; await anggotaTim.upsert ({ where, create, update });'],
    ['dot-chain terpecah dengan spasi sebelum kurung', ['await tx', '  .anggotaTim', '  .create ({ data: { timId } });'].join('\n')],
    ['kurung di baris berikutnya', ['await tx.anggotaTim.create', '  ({ data: { timId } });'].join('\n')],
  ])('RED: mendeteksi penulisan langsung walau ada whitespace sebelum "(" yang valid bagi lint — %s (review independen, issue #58)', (_label, source) => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-whitespace-writer.ts');
    const violations = findModelWriteViolations(source, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations.length).toBeGreaterThan(0);
  });

  it('tidak salah tangkap pembacaan dengan whitespace sebelum "(" (findMany/count/findUnique)', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-whitespace-reader.ts');
    const fakeSource = [
      'const rows = await tx.anggotaTim.findMany ({ where: { timId } });',
      'const n = await tx.anggotaTim.count ({ where: { timId } });',
      'const one = await tx.anggotaTim.findUnique ({ where: { id } });',
    ].join('\n');
    const violations = findModelWriteViolations(fakeSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations).toHaveLength(0);
  });

  it('RED: mendeteksi raw SQL ($executeRawUnsafe) yang memutasi tabel anggota_tim langsung (review independen, issue #58)', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-raw-sql-writer.ts');
    const fakeSource = 'await tx.$executeRawUnsafe(`UPDATE "anggota_tim" SET is_ketua = true WHERE id = \'${id}\'`);';
    const violations = findRawSqlWriteViolations(fakeSource, fakeFile, 'anggota_tim');
    expect(violations).toHaveLength(1);
  });

  it('RED: mendeteksi raw SQL ($executeRaw tagged template) INSERT INTO anggota_tim', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-raw-sql-insert-writer.ts');
    const fakeSource = [
      'await tx.$executeRaw`',
      '  INSERT INTO "anggota_tim" ("id", "tim_id", "pegawai_id")',
      '  VALUES (${id}, ${timId}, ${pegawaiId})',
      '`;',
    ].join('\n');
    const violations = findRawSqlWriteViolations(fakeSource, fakeFile, 'anggota_tim');
    expect(violations).toHaveLength(1);
  });

  it('tidak salah tangkap raw SQL mutasi tabel LAIN (bukan anggota_tim) — mis. kursor changes', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-safe-raw-sql-other-table.ts');
    const fakeSource = [
      'await client.$queryRaw`',
      '  INSERT INTO "sync_tim_membership_change_cursor" ("id", "value") VALUES (1, 1)',
      '  ON CONFLICT ("id") DO UPDATE SET "value" = "sync_tim_membership_change_cursor"."value" + 1',
      '  RETURNING "value"',
      '`;',
    ].join('\n');
    expect(findRawSqlWriteViolations(fakeSource, fakeFile, 'anggota_tim')).toHaveLength(0);
  });

  it('tidak salah tangkap raw SQL BACA (SELECT ... FOR UPDATE) terhadap anggota_tim — lihat tim-membership-change-backfill.ts', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-safe-raw-sql-select-for-update.ts');
    const fakeSource = [
      'const rows = await tx.$queryRaw<TeamMembershipRecord[]>`',
      '  SELECT "id", "tim_id" AS "timId" FROM "anggota_tim" WHERE "id" = ${id} FOR UPDATE',
      '`;',
    ].join('\n');
    expect(findRawSqlWriteViolations(fakeSource, fakeFile, 'anggota_tim')).toHaveLength(0);
  });

  it('RED: mendeteksi raw SQL mutasi anggota_tim yang SQL-nya dipisah jauh dari pemanggil $executeRawUnsafe (variabel, bukan satu ekspresi)', () => {
    // Review issue #58: heuristik jarak 400 karakter dari marker `$executeRaw*`
    // dilewati dengan menaruh SQL di konstanta lebih dulu lalu memanggil
    // `$executeRawUnsafe(sql)` jauh di bawahnya.
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-raw-sql-variable-writer.ts');
    const fakeSource = [
      'const sql = `UPDATE "anggota_tim" SET is_ketua = true WHERE id = $1`;',
      ...Array.from({ length: 30 }, (_, i) => `// baris pengisi ${i} supaya melewati jendela jarak karakter lama`),
      'await tx.$executeRawUnsafe(sql, id);',
    ].join('\n');
    expect(findRawSqlWriteViolations(fakeSource, fakeFile, 'anggota_tim')).toHaveLength(1);
  });

  it('RED: mendeteksi DELETE FROM anggota_tim tanpa kutip dan dengan schema public', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-raw-sql-delete-writer.ts');
    expect(
      findRawSqlWriteViolations('await tx.$executeRaw`DELETE FROM public.anggota_tim WHERE id = ${id}`;', fakeFile, 'anggota_tim'),
    ).toHaveLength(1);
    expect(
      findRawSqlWriteViolations('await tx.$executeRaw`DELETE FROM anggota_tim WHERE id = ${id}`;', fakeFile, 'anggota_tim'),
    ).toHaveLength(1);
  });

  it('RED: mendeteksi accessor yang di-alias lewat destructuring (const { anggotaTim } = tx; anggotaTim.create(...))', () => {
    // Review issue #58: pola `.anggotaTim.create(` mengharuskan titik di depan,
    // jadi alias hasil destructuring lolos tanpa terdeteksi.
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-alias-writer.ts');
    const fakeSource = ['const { anggotaTim } = tx;', 'await anggotaTim.create({ data: { timId, pegawaiId } });'].join('\n');
    expect(
      findModelWriteViolations(fakeSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [REGISTERED_WRITE_DOOR]).length,
    ).toBeGreaterThan(0);
  });

  it.each([
    ['bracket pada verb: tx.anggotaTim[\'create\'](', "await tx.anggotaTim['create']({ data: { timId, pegawaiId } });"],
    ['bracket pada model DAN verb', 'await tx["anggotaTim"]["deleteMany"]({ where: { timId } });'],
    ['bracket verb dengan spasi dan kutip backtick', 'await tx.anggotaTim [ `update` ] ({ where: { id }, data: {} });'],
    ['optional chaining pada accessor', 'await tx?.anggotaTim?.create({ data: { timId } });'],
    ['bracket verb terpecah antar-baris', ['await tx', '  .anggotaTim', "  ['createMany']({ data: rows });"].join('\n')],
  ])('RED: mendeteksi akses method via bracket/optional chaining — %s (review independen, issue #58)', (_label, source) => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-bracket-method-writer.ts');
    const violations = findModelWriteViolations(source, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations.length).toBeGreaterThan(0);
  });

  it.each([
    ['alias variabel dari accessor titik', ['const members = tx.anggotaTim;', 'await members.create({ data: { timId } });'].join('\n')],
    ['alias variabel dari bracket', ["const members = tx['anggotaTim'];", 'await members.deleteMany({ where: { timId } });'].join('\n')],
    ['alias dari this.prisma', ['const repo = this.prisma.anggotaTim', 'await repo.update({ where: { id }, data: {} })'].join('\n')],
    ['alias destructuring dengan rename', ['const { anggotaTim: members } = tx;', 'await members.upsert({ where, create, update });'].join('\n')],
    ['alias + method bracket', ['let members = tx.anggotaTim;', "await members['create']({ data: { timId } });"].join('\n')],
  ])('RED: mendeteksi penulisan lewat alias variabel accessor — %s (review independen, issue #58)', (_label, source) => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-variable-alias-writer.ts');
    const violations = findModelWriteViolations(source, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations.length).toBeGreaterThan(0);
  });

  it.each([
    ['awalan $', ['const $members = tx.anggotaTim;', 'await $members.create({ data: { timId } });'].join('\n')],
    ['akhiran $', ['const members$ = tx.anggotaTim;', 'await members$.create({ data: { timId } });'].join('\n')],
    ['hanya $', ['const $ = tx.anggotaTim;', 'await $.deleteMany({ where: { timId } });'].join('\n')],
    ['$ di tengah dan metakarakter regex lain', ['const a$b = tx.anggotaTim;', 'await a$b.update({ where: { id }, data: {} });'].join('\n')],
    ['$ + bracket pada verb', ['const $members = tx.anggotaTim;', "await $members['create']({ data: { timId } });"].join('\n')],
    ['$ + bracket pada model', ["const members$ = tx['anggotaTim'];", 'await members$?.upsert({ where, create, update });'].join('\n')],
    ['$ + destructuring rename', ['const { anggotaTim: $members } = tx;', 'await $members.createMany({ data: rows });'].join('\n')],
    ['$ + destructuring rename akhiran', ['const { anggotaTim: members$ } = tx;', 'await members$.updateMany({ where, data: {} });'].join('\n')],
    ['$ + dot-chain terpecah antar-baris', ['let $members = this.prisma.anggotaTim;', 'await $members', "  ['deleteMany']({ where: { timId } });"].join('\n')],
  ])('RED: alias berisi $ tetap terdeteksi (identifier JS valid, bukan metakarakter regex) — %s', (_label, source) => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-dollar-alias-writer.ts');
    const violations = findModelWriteViolations(source, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations.length).toBeGreaterThan(0);
  });

  it('alias berisi $ hanya cocok persis: baca, nama serupa, dan alias model lain tidak salah tangkap', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-dollar-alias-reader.ts');
    const fakeSource = [
      'const $members = tx.anggotaTim;',
      'const members$ = tx.anggotaTim;',
      'await $members.findMany({ where: { timId } });',
      "await members$['count']({ where: { timId } });",
      // Nama mirip alias tapi BUKAN alias: `$` bukan anchor/wildcard dan tidak boleh melonggarkan pencocokan.
      'await members.create({ data: {} });',
      'await x$members.create({ data: {} });',
      'await $membersX.create({ data: {} });',
      'await obj.$members.create({ data: {} });',
      'await members$x.create({ data: {} });',
      // Alias model lain (bukan anggotaTim) tidak dihitung.
      'const $other = tx.pegawai;',
      'await $other.create({ data: {} });',
    ].join('\n');
    const violations = findModelWriteViolations(fakeSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations).toHaveLength(0);
  });

  it('nama accessor model berisi $ atau metakarakter regex diperlakukan literal, bukan pola', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-dollar-accessor-writer.ts');
    const allowed = [REGISTERED_WRITE_DOOR];
    expect(
      findModelWriteViolations('await tx.$tim.create({ data: {} });', fakeFile, '$tim', 'timRel', allowed),
    ).toHaveLength(1);
    expect(
      findModelWriteViolations('await tx.timx.create({ data: {} });', fakeFile, 'tim.', 'timRel', allowed),
    ).toHaveLength(0);
    expect(
      findModelWriteViolations('const z = tx.$tim;\nawait z.delete({ where });', fakeFile, '$tim', 'timRel', allowed)
        .length,
    ).toBeGreaterThan(0);
  });

  it('tidak salah tangkap alias yang hanya dipakai membaca, dan variabel lain yang kebetulan bernama create/update', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-safe-alias-reader.ts');
    const fakeSource = [
      'const members = tx.anggotaTim;',
      'const rows = await members.findMany({ where: { timId } });',
      "const n = await members['count']({ where: { timId } });",
      // Rantai lanjutan BUKAN alias model: `rows` hasil query, `rows.create` bukan milik Prisma.
      'const hasil = await tx.anggotaTim',
      '  .findMany({ where: { timId } });',
      'hasil.update({ x: 1 });',
      'const other = tx.pegawai;',
      'await other.create({ data: {} });',
    ].join('\n');
    const violations = findModelWriteViolations(fakeSource, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [
      REGISTERED_WRITE_DOOR,
    ]);
    expect(violations).toHaveLength(0);
  });

  it('scripts/: tidak ada penulisan anggotaTim langsung, tanpa pengecualian (fix-deleted-anggota.ts sudah lewat pintu tulis)', () => {
    // Review independen issue #58: guard sebelumnya hanya memindai `src/`.
    // `fix-deleted-anggota.ts` pernah menulis `anggotaTim` langsung
    // (restore/hapus permanen) dan didaftarkan sebagai utang teknis; keputusan
    // pengguna menghapus kedua aksi itu, jadi daftar pengecualian dikosongkan.
    const scriptsRoot = resolve(process.cwd(), 'scripts');
    const violations = scanForModelWriteViolations(
      scriptsRoot,
      MODEL_ACCESSOR,
      RELATION_FIELD,
      [],
      undefined,
      SCOPED_RELATIONS,
    );
    expect(violations, JSON.stringify(violations, null, 2)).toHaveLength(0);
  });

  describe('field relasi lain ke AnggotaTim (review independen issue #58): Tim.anggota, Pegawai.anggotaTimStatusDiubah', () => {
    const fakeFile = resolve(SRC_ROOT, 'application/services/fake-relation-writer.ts');
    const detect = (source: string) =>
      findModelWriteViolations(source, fakeFile, MODEL_ACCESSOR, RELATION_FIELD, [REGISTERED_WRITE_DOOR], undefined, SCOPED_RELATIONS);

    it('RED: mendeteksi nested write Tim.anggota di dalam tim.update', () => {
      expect(detect('await tx.tim.update({ where: { id }, data: { anggota: { create: { pegawaiId } } } });')).toHaveLength(1);
    });

    it('RED: mendeteksi Tim.anggota di dalam tim.create dan yang dipecah antar-baris (format Prettier)', () => {
      const source = [
        'await tx.tim.create({',
        '  data: {',
        '    name,',
        '    anggota: {',
        '      createMany: { data: rows },',
        '    },',
        '  },',
        '});',
      ].join('\n');
      expect(detect(source).length).toBeGreaterThan(0);
    });

    it('RED: mendeteksi Tim.anggota yang bersarang lewat relasi tim dari model lain', () => {
      const source = 'await tx.unitKerja.update({ where: { id }, data: { tim: { update: { where: { id: timId }, data: { anggota: { deleteMany: {} } } } } } });';
      expect(detect(source)).toHaveLength(1);
    });

    it('RED: mendeteksi Pegawai.anggotaTimStatusDiubah (relasi balik status diubah oleh)', () => {
      expect(
        detect('await tx.pegawai.update({ where: { id }, data: { anggotaTimStatusDiubah: { updateMany: { where: {}, data: { catatan: null } } } } });'),
      ).toHaveLength(1);
    });

    it('RED: mendeteksi connect/set/disconnect lewat relasi (mengubah FK anggota_tim)', () => {
      expect(detect('await tx.pegawai.update({ where: { id }, data: { anggotaTim: { connect: { id: anggotaId } } } });')).toHaveLength(1);
      expect(detect('await tx.tim.update({ where: { id }, data: { anggota: { set: [] } } });')).toHaveLength(1);
      expect(detect('await tx.pegawai.update({ where: { id }, data: { anggotaTimStatusDiubah: { disconnect: [{ id }] } } });')).toHaveLength(1);
    });

    it('tidak salah tangkap field `anggota` model lain (RKAnggota.anggota) walau ada tim pada pernyataan lain', () => {
      const source = [
        'const tim = await tx.tim.findFirst({ where: { id } });',
        'await tx.rkAnggota.create({ data: { rkKetuaId, anggota: { create: { pegawaiId } } } });',
      ].join('\n');
      expect(detect(source)).toHaveLength(0);
    });

    it('tidak salah tangkap pembacaan Tim.anggota / Pegawai.anggotaTimStatusDiubah', () => {
      const source = [
        'await tx.tim.findMany({ where: { anggota: { some: { pegawaiId } } }, include: { anggota: { where: { deletedAt: null } } } });',
        'await tx.pegawai.findFirst({ where: { anggotaTimStatusDiubah: { none: {} } }, select: { anggotaTim: { select: { id: true } } } });',
        'await tx.tim.update({ where: { id }, data: { name }, include: { anggota: { where: { deletedAt: null } } } });',
      ].join('\n');
      expect(detect(source)).toHaveLength(0);
    });
  });
  describe('berkas operasional terlacak di luar src/ (root, scripts/, scratch/, prisma/) — review independen issue #58', () => {
    it('detektor tetap menangkap pola restore/hapus-permanen skrip legacy lama (fixture teks, bukan berkas)', () => {
      const file = resolve(REPO_ROOT, 'check-anggota-status.ts');
      const legacy = [
        "await prisma.anggotaTim.update({ where: { id }, data: { deletedAt: null } });",
        "await prisma.anggotaTim.delete({ where: { id } });",
        "await prisma.anggotaTim.updateMany({ where: { deletedAt: { not: null } }, data: { deletedAt: null } });",
        "await prisma.anggotaTim.deleteMany({ where: { deletedAt: { not: null } } });",
      ].join('\n');
      const snippets = findModelWriteViolations(legacy, file, MODEL_ACCESSOR, RELATION_FIELD, []).map((v) => v.snippet);
      expect(snippets).toEqual(
        expect.arrayContaining([
          expect.stringContaining('anggotaTim.update('),
          expect.stringContaining('anggotaTim.delete('),
          expect.stringContaining('anggotaTim.updateMany('),
          expect.stringContaining('anggotaTim.deleteMany('),
        ]),
      );
    });

    it('skrip legacy (check-anggota-status.ts, scripts/fix-deleted-anggota.ts) bersih tanpa pengecualian: tak ada tulis anggotaTim/raw SQL anggota_tim', () => {
      for (const file of LEGACY_SCRIPT_FILES) {
        const source = readFileSync(file, 'utf8');
        const modelWrites = findModelWriteViolations(source, file, MODEL_ACCESSOR, RELATION_FIELD, [], TABLE_NAME, SCOPED_RELATIONS);
        expect(modelWrites, relative(REPO_ROOT, file)).toHaveLength(0);
        expect(findRawSqlWriteViolations(source, file, TABLE_NAME), relative(REPO_ROOT, file)).toHaveLength(0);
      }
    });

    it('berkas root repo tidak membuat PrismaClient sendiri (AGENTS.md: hanya prisma/ dan scripts/)', () => {
      const offenders = listRootSourceFiles(REPO_ROOT)
        .filter((file) => /new\s+PrismaClient\s*\(/.test(readFileSync(file, 'utf8')))
        .map((file) => relative(REPO_ROOT, file));
      expect(offenders).toEqual([]);
    });

    it('root repo ikut dipindai: file kode root terlacak masuk daftar, subfolder dan non-kode tidak', () => {
      const files = listOperationalFiles().map((f) => relative(REPO_ROOT, f));
      expect(files).toContain('check-anggota-status.ts');
      expect(files).toContain('audit-roles.mjs');
      expect(files).toContain('scripts/fix-deleted-anggota.ts');
      expect(files).not.toContain('README.md');
      expect(files.filter((f) => f.startsWith('src/') || f.startsWith('tests/'))).toEqual([]);
    });

    it('tidak ada penulisan anggotaTim di berkas operasional di luar pengecualian terdaftar', () => {
      const violations = scanOperational(OPERATIONAL_ALLOWED_FILES);
      expect(violations, JSON.stringify(violations, null, 2)).toHaveLength(0);
    });

    it('pengecualian tidak basi: tiap file terdaftar MASIH memuat penulisan (bila sudah bersih, hapus dari daftar)', () => {
      for (const file of OPERATIONAL_ALLOWED_FILES) {
        const violations = findModelWriteViolations(readFileSync(file, 'utf8'), file, MODEL_ACCESSOR, RELATION_FIELD, []);
        expect(violations.length, `pengecualian basi: ${relative(REPO_ROOT, file)}`).toBeGreaterThan(0);
      }
    });

    it('RED: file operasional BARU yang menulis anggotaTim tidak lolos hanya karena pengecualian lama', () => {
      const fake = resolve(REPO_ROOT, 'fix-something-new.ts');
      const violations = findModelWriteViolations(
        'await prisma.anggotaTim.updateMany({ data: { deletedAt: null } });',
        fake,
        MODEL_ACCESSOR,
        RELATION_FIELD,
        OPERATIONAL_ALLOWED_FILES,
      );
      expect(violations).toHaveLength(1);
    });

    describe('helper enumerasi', () => {
      it('listRootSourceFiles non-rekursif dan mencakup .ts/.tsx/.js/.mjs/.cjs; listSourceFiles juga mencakup js/mjs/cjs', () => {
        const dir = mkdtempSync(join(tmpdir(), 'write-door-'));
        try {
          mkdirSync(join(dir, 'nested'));
          for (const name of ['a.ts', 'b.tsx', 'c.js', 'd.mjs', 'e.cjs', 'f.md', 'nested/g.mjs']) {
            writeFileSync(join(dir, name), '');
          }
          const rel = (files: string[]) => files.map((f) => relative(dir, f)).sort();
          expect(rel(listRootSourceFiles(dir))).toEqual(['a.ts', 'b.tsx', 'c.js', 'd.mjs', 'e.cjs']);
          expect(rel(listSourceFiles(dir))).toEqual(['a.ts', 'b.tsx', 'c.js', 'd.mjs', 'e.cjs', 'nested/g.mjs']);
        } finally {
          rmSync(dir, { recursive: true, force: true });
        }
      });
    });
  });
});
