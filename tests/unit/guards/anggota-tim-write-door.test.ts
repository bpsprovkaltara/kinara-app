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
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  findModelWriteViolations,
  findRawSqlWriteViolations,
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
/**
 * Skrip ops pra-issue-56 yang menulis `anggotaTim` langsung di luar pintu
 * tulis domain — pengecualian TERDOKUMENTASI (bukan celah guard), sama
 * seperti `prisma/seed.ts` dikecualikan dari scan `src/` di atas. Lihat test
 * "scripts/: fix-deleted-anggota.ts ..." di bawah untuk alasan lengkap.
 */
const SCRIPTS_ALLOWED_FILES = [resolve(process.cwd(), 'scripts/fix-deleted-anggota.ts')];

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

  it('scripts/: fix-deleted-anggota.ts menulis anggotaTim langsung di luar pintu tulis (keputusan terdokumentasi, bukan celah diam-diam)', () => {
    // Review independen issue #58: guard sebelumnya hanya memindai `src/`,
    // melewatkan skrip ops `scripts/fix-deleted-anggota.ts` yang memanggil
    // `prisma.anggotaTim.updateMany`/`deleteMany` LANGSUNG — pelanggaran
    // invariant satu pintu tulis yang NYATA (bukan teoretis), bukan hanya
    // celah metodologi guard. Skrip ini mendahului issue #56 (belum ada feed
    // changes saat dibuat) dan tetap di luar pintu tulis seperti
    // `prisma/seed.ts` (AGENTS.md §Perintah) — didaftarkan sebagai
    // pengecualian TERDOKUMENTASI di `anggota-tim-write-door.test.ts`
    // (SCRIPTS_ALLOWED_FILES di bawah), bukan luput tanpa disadari.
    const scriptsRoot = resolve(process.cwd(), 'scripts');
    const violations = scanForModelWriteViolations(
      scriptsRoot,
      MODEL_ACCESSOR,
      RELATION_FIELD,
      SCRIPTS_ALLOWED_FILES,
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
});
