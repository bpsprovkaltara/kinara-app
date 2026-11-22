/**
 * Modul: util penjaga "pintu tulis" model Prisma (issue #58 AC3). Memindai
 * teks source TypeScript untuk pola penulisan Prisma langsung terhadap satu
 * model — accessor titik (`.model.verb(`) maupun nested write lewat field
 * relasi (`relationField: { verb: ... }`) — dipakai menegakkan invariant
 * "satu pintu tulis" (AGENTS.md). Lihat
 * `tests/unit/guards/anggota-tim-write-door.test.ts` untuk pemakaiannya.
 *
 * Hanya dipakai oleh test (bukan kode produksi) — sengaja ditaruh di
 * `tests/utils/`, bukan `src/`, supaya tidak ikut gate coverage server.
 */
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

export interface WriteDoorViolation {
  file: string;
  line: number;
  snippet: string;
}

/** Verb mutasi Prisma yang relevan — `findMany`/`findUnique`/`count`/dll (baca) sengaja tidak diikutkan. */
const WRITE_VERBS = [
  'create',
  'createMany',
  // Prisma 6.x (Prisma Client 6.19 di repo ini) — `createManyAndReturn`/
  // `updateManyAndReturn` adalah verb TULIS yang mengembalikan baris
  // (review independen, issue #58, finding guard): secara tekstual berisi
  // substring "createMany"/"updateMany" tapi tidak diikuti langsung oleh
  // "(" (ada "AndReturn" di antaranya), jadi TIDAK tertangkap alternation
  // regex lama tanpa entri eksplisit ini.
  'createManyAndReturn',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
  'delete',
  'deleteMany',
];

/**
 * Verb di dalam blok field relasi (nested write): verb tulis biasa PLUS operasi
 * yang mengubah foreign key baris anak lewat relasi satu-ke-banyak
 * (`connect`/`connectOrCreate`/`disconnect`/`set`) — semuanya menulis `anggota_tim`
 * walau tidak lewat `.anggotaTim.verb(`. Pembacaan (`some`/`none`/`every`/`where`/
 * `select`/`include`/`orderBy`) tidak termasuk.
 */
const NESTED_RELATION_VERBS = [...WRITE_VERBS, 'connect', 'connectOrCreate', 'disconnect', 'set'];

/**
 * Field relasi yang namanya AMBIGU antar-model (mis. `Tim.anggota` ke AnggotaTim
 * vs `RKAnggota.anggota` ke AnggotaRKAnggota) hanya dihitung bila berada di dalam
 * penulisan model induk yang benar (`parentModelAccessor`, mis. `tim`).
 */
export interface ScopedRelation {
  field: string;
  parentModelAccessor: string;
}

const SKIP_DIRS = new Set(['node_modules', '.next', 'generated-client']);

/**
 * Ekstensi source yang dipindai. `.js`/`.mjs`/`.cjs` ikut: skrip ops di luar
 * `src/` (mis. `audit-roles.mjs`, `scratch/*.js`) dapat memanggil Prisma sama
 * bahayanya dengan `.ts`.
 */
const SOURCE_FILE_PATTERN = /\.(?:[cm]?js|tsx?)$/;

/** Daftar file source di bawah `rootDir`, rekursif, melewati folder yang tidak relevan. */
export function listSourceFiles(rootDir: string): string[] {
  const results: string[] = [];
  function walk(dir: string) {
    for (const entry of readdirSync(dir)) {
      if (SKIP_DIRS.has(entry)) continue;
      const full = join(dir, entry);
      const stats = statSync(full);
      if (stats.isDirectory()) {
        walk(full);
      } else if (SOURCE_FILE_PATTERN.test(entry)) {
        results.push(full);
      }
    }
  }
  walk(rootDir);
  return results;
}

/**
 * File source yang berada LANGSUNG di `dir` (tidak rekursif). Dipakai untuk
 * root repo: skrip ops liar di root (mis. `check-anggota-status.ts`) luput dari
 * pemindaian `src/` dan `scripts/`, sementara menelusuri root secara rekursif
 * akan ikut memindai `src/`, `tests/`, dan worktree di `.claude/`.
 */
export function listRootSourceFiles(dir: string): string[] {
  return readdirSync(dir)
    .map((entry) => join(dir, entry))
    .filter((full) => statSync(full).isFile() && SOURCE_FILE_PATTERN.test(full));
}

/**
 * Escape metakarakter regex supaya string dipakai sebagai literal. WAJIB untuk
 * setiap identifier/nama yang disisipkan ke pola: `$` adalah karakter identifier
 * JS yang valid (`$members`, `members$`) sekaligus anchor regex, sehingga tanpa
 * escape alias semacam itu diam-diam tidak pernah cocok dan guard dilewati.
 */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\\-/]/g, '\\$&');
}

/** Gabungkan nama-nama literal menjadi alternation regex yang sudah di-escape. */
function literalAlternation(names: string[]): string {
  return names.map(escapeRegExp).join('|');
}

/** Kelas karakter kutip untuk akses bracket: `'`, `"`, atau backtick. */
const QUOTE = '[\'"`]';

/**
 * Pola pemanggilan method tulis: `<head>` lalu `.verb(`, `?.verb(`, atau
 * `['verb'](` (bracket, boleh diawali `?.`), dengan whitespace/newline bebas
 * sebelum `(`. Dijalankan pada window multi-baris, bukan satu baris.
 */
function callPattern(head: string, verbs: string): RegExp {
  return new RegExp(
    `${head}\\s*(?:\\??\\.\\s*(?:${verbs})|\\??\\.?\\s*\\[\\s*${QUOTE}(?:${verbs})${QUOTE}\\s*\\])\\s*\\(`,
  );
}

/**
 * Nama variabel yang diisi accessor model dalam satu source (alias garis-lurus):
 * `const x = tx.anggotaTim;`, `const x = tx['anggotaTim']`, dan
 * `const { anggotaTim: x } = tx`. Hanya alias yang SELESAI di accessor model
 * (tidak diikuti `.`/`[`/`?`/`(`): `const rows = await tx.anggotaTim.findMany(...)`
 * bukan alias. Keterbatasan yang diterima (heuristik teks, bukan type-check):
 * alias yang dioper antar-fungsi/antar-file atau lewat parameter tidak terlacak.
 */
function findModelAliases(source: string, modelAccessor: string): string[] {
  const accessor = escapeRegExp(modelAccessor);
  const ident = '([A-Za-z_$][\\w$]*)';
  const assigned = new RegExp(
    `\\b(?:const|let|var)\\s+${ident}\\s*=\\s*[^;=\\n]*?(?:\\??\\.\\s*${accessor}|\\[\\s*${QUOTE}${accessor}${QUOTE}\\s*\\])(?![\\w$])(?!\\s*[.\\[?(])`,
    'g',
  );
  const renamed = new RegExp(`\\{[^}]*(?<![\\w$])${accessor}\\s*:\\s*${ident}[^}]*\\}\\s*=`, 'g');
  const names = new Set<string>();
  for (const match of source.matchAll(assigned)) names.add(match[1]!);
  for (const match of source.matchAll(renamed)) names.add(match[1]!);
  names.delete(modelAccessor);
  return [...names];
}

/**
 * Cari pelanggaran pintu tulis untuk satu model pada satu teks source.
 * `allowedFiles` adalah path pintu tulis terdaftar — pelanggaran pada file
 * itu sendiri diabaikan (di sanalah tulisan memang seharusnya terjadi).
 *
 * Window SETIAP baris digabung dengan `NESTED_WRITE_WINDOW_LINES - 1` baris
 * SETELAHNYA sebelum diuji pola nested write (review independen, issue #58):
 * pemformatan Prettier yang wajar untuk objek nested memisahkan field relasi
 * (`anggotaTim: {`) dan verb tulis (`create: {`) ke baris berbeda — pola
 * single-line saja melewatkan kasus itu. Window SENGAJA kecil (2 baris, bukan
 * seluruh file atau window besar): verb harus langsung menyusul pembuka blok
 * relasi (`\s*` di pola di bawah boleh melintasi SATU newline+indentasi),
 * supaya window tidak "menembus" ke blok objek lain yang tidak berkaitan
 * tapi kebetulan berdekatan (window besar menyebabkan false-positive nyata —
 * dibuktikan gagal pada fixture baca multiline sebelum ukuran ini dipilih).
 * Keterbatasan yang diterima: field relasi dan verb yang dipisah BARIS
 * KOMENTAR di antaranya (bukan pola Prettier wajar) tidak akan tertangkap —
 * di luar window 2 baris ini dengan sengaja, bukan luput tanpa disadari.
 * `violations` dilaporkan pada baris AWAL window. Accessor langsung
 * (`.model.verb(`) TIDAK butuh window — pola itu selalu satu ekspresi dalam
 * satu baris pada gaya penulisan repo ini.
 */
const NESTED_WRITE_WINDOW_LINES = 2;

/**
 * Window gabungan `windowLines` baris MULAI dari `idx` (baris saat ini +
 * baris sesudahnya), dipakai accessor dan nested-write agar keduanya
 * menangkap pola yang terpecah antar-baris (review independen, issue #58):
 * accessor dot-chain panjang (`tx\n  .anggotaTim\n  .create(`) sama
 * rawannya dengan nested write yang field/verb-nya di baris berbeda, yang
 * sudah ditangani lebih dulu lewat window ini.
 */
function joinWindow(lines: string[], idx: number, windowLines: number): string {
  return lines.slice(idx, idx + windowLines).join('\n');
}

export function findModelWriteViolations(
  source: string,
  filePath: string,
  modelAccessor: string,
  /** Satu atau beberapa nama field relasi yang NAMANYA khas model ini (tidak ambigu antar-model). */
  relationField: string | string[],
  allowedFiles: string[],
  /**
   * Nama tabel ter-`@map` model ini (snake_case), opsional. Bila diisi,
   * guard JUGA memindai raw SQL (`$executeRaw`/`$executeRawUnsafe`/
   * `$queryRaw`/`$queryRawUnsafe`) yang memutasi tabel ini langsung —
   * lubang nyata yang luput dari pola Prisma Client di atas (review
   * independen, issue #58). Dibiarkan opsional (bukan parameter wajib)
   * supaya pemanggil lama yang belum tahu nama tabel modelnya tidak perlu
   * diubah sama sekali.
   */
  rawSqlTableName?: string,
  /** Field relasi bernama ambigu — lihat {@link ScopedRelation}. */
  scopedRelations: ScopedRelation[] = [],
): WriteDoorViolation[] {
  if (allowedFiles.includes(filePath)) return [];
  const verbs = WRITE_VERBS.join('|');
  const nestedVerbs = NESTED_RELATION_VERBS.join('|');
  const accessor = escapeRegExp(modelAccessor);
  const relationFields = literalAlternation(Array.isArray(relationField) ? relationField : [relationField]);
  // `\s*` (termasuk newline) di antara `.model` dan `.verb(` menangkap dot-chain
  // yang dipecah antar-baris oleh Prettier untuk pemanggilan panjang — diuji
  // pada window gabungan (bukan satu baris), sama seperti nested write di bawah.
  // `\s*` juga dipasang SEBELUM `(`: `tx.anggotaTim.create ({...})` valid bagi lint dan
  // formatter dapat memecahnya (review independen, issue #58).
  // Prefiks `(?<![\\w$])` (bukan `\\.`) agar alias hasil destructuring
  // (`const { anggotaTim } = tx; anggotaTim.create(`) juga tertangkap, bukan
  // hanya accessor titik `tx.anggotaTim.create(`.
  // Notasi bracket (`tx['anggotaTim'].create(`) dan akses method lewat bracket
  // (`tx.anggotaTim['create'](`, `tx['anggotaTim']['create'](`) serta optional
  // chaining (`tx?.anggotaTim?.create(`) — jalan pintas yang sama bahayanya.
  const accessorPattern = callPattern(`(?:(?<![\\w$])${accessor}|\\[\\s*${QUOTE}${accessor}${QUOTE}\\s*\\])`, verbs);
  // Alias variabel (`const members = tx.anggotaTim; members.create(`, atau
  // `const { anggotaTim: members } = tx`): nama alias dikumpulkan dari seluruh
  // source lalu dipindai sebagai accessor tambahan. `(?<![\\w$.])` — alias tidak
  // boleh berawalan titik (`obj.members.create(` bukan alias itu). Nama alias
  // di-escape: `$members`/`members$` adalah identifier valid, bukan anchor regex.
  const aliasNames = findModelAliases(source, modelAccessor);
  const aliasPattern = aliasNames.length
    ? callPattern(`(?<![\\w$.])(?:${literalAlternation(aliasNames)})`, verbs)
    : null;
  const nestedWritePattern = new RegExp(`(?<![\\w$])(?:${relationFields})\\s*:\\s*\\{\\s*(?:${nestedVerbs})\\b`);
  const violations: WriteDoorViolation[] = [];
  const lines = source.split('\n');
  lines.forEach((lineText, idx) => {
    if (accessorPattern.test(lineText) || aliasPattern?.test(lineText)) {
      violations.push({ file: filePath, line: idx + 1, snippet: lineText.trim() });
      return;
    }
    const window = joinWindow(lines, idx, NESTED_WRITE_WINDOW_LINES);
    if (
      accessorPattern.test(window) ||
      aliasPattern?.test(window) ||
      nestedWritePattern.test(window)
    ) {
      violations.push({ file: filePath, line: idx + 1, snippet: lineText.trim() });
    }
  });
  violations.push(...findScopedRelationWriteViolations(source, filePath, scopedRelations));
  if (rawSqlTableName) {
    violations.push(...findRawSqlWriteViolations(source, filePath, rawSqlTableName));
  }
  return violations;
}

/**
 * Pindai nested write lewat field relasi yang namanya ambigu antar-model
 * (review independen, issue #58: `Tim.anggota` luput dari guard karena nama
 * `anggota` juga dipakai model lain). Pelanggaran = `field: { <verb tulis>`
 * di dalam PERNYATAAN (dari `;` sebelumnya) yang memuat penulisan model induk:
 * `.tim.<verb>(` atau nested write `tim: { create|update|upsert|... `.
 *
 * Keterbatasan yang diterima (heuristik teks, bukan type-check): induk yang
 * dibuat lewat variabel/alias, dan pernyataan tanpa titik koma, tidak tertangkap.
 */
export function findScopedRelationWriteViolations(
  source: string,
  filePath: string,
  scopedRelations: ScopedRelation[],
): WriteDoorViolation[] {
  const nestedVerbs = NESTED_RELATION_VERBS.join('|');
  const violations: WriteDoorViolation[] = [];
  for (const { field: rawField, parentModelAccessor: rawParent } of scopedRelations) {
    const field = escapeRegExp(rawField);
    const parentModelAccessor = escapeRegExp(rawParent);
    const nested = new RegExp(`(?<![\\w$])${field}\\s*:\\s*\\{\\s*(?:${nestedVerbs})\\b`, 'g');
    const parentWrite = new RegExp(
      `(?<![\\w$])${parentModelAccessor}\\s*\\.\\s*(?:${WRITE_VERBS.join('|')})\\s*\\(` +
        `|(?<![\\w$])${parentModelAccessor}\\s*:\\s*\\{\\s*(?:create|createMany|update|upsert|connectOrCreate)\\b`,
    );
    for (const match of source.matchAll(nested)) {
      const index = match.index ?? 0;
      const statement = source.slice(source.lastIndexOf(';', index) + 1, index);
      if (!parentWrite.test(statement)) continue;
      const line = source.slice(0, index).split('\n').length;
      violations.push({ file: filePath, line, snippet: source.split('\n')[line - 1]!.trim() });
    }
  }
  return violations;
}

/**
 * Pindai raw SQL yang memutasi `tableName` secara langsung — lubang guard
 * pintu tulis yang nyata (review independen, issue #58): verb Prisma Client
 * di atas tidak pernah melihat raw SQL sama sekali.
 *
 * Pola STRUKTURAL: keyword mutasi (`INSERT INTO`/`UPDATE`/`DELETE FROM`)
 * langsung diikuti nama tabel (boleh berkutip dan/atau berawalan `public.`).
 * Sengaja TIDAK bergantung pada jarak ke marker `$executeRaw*`/`$queryRaw*`:
 * heuristik jarak dilewati dengan menaruh SQL di konstanta lalu memanggil
 * `$executeRawUnsafe(sql)` jauh di bawahnya. Konsekuensi yang diterima: SQL
 * yang nama tabelnya dirakit dinamis (`${tabel}`) tidak tertangkap.
 *
 * `SELECT ... FOR UPDATE` (baca dengan lock, bukan tulis — lihat
 * `tim-membership-change-backfill.ts`) tidak tertangkap karena `UPDATE`-nya
 * tidak langsung diikuti nama tabel; tabel lain (mis. kursor changes)
 * tidak tertangkap karena nama tabelnya berbeda.
 */
export function findRawSqlWriteViolations(
  source: string,
  filePath: string,
  tableName: string,
): WriteDoorViolation[] {
  const quote = `["'\`]?`;
  const table = escapeRegExp(tableName);
  const pattern = new RegExp(
    `\\b(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+(?:ONLY\\s+)?(?:${quote}public${quote}\\s*\\.\\s*)?${quote}${table}${quote}(?![\\w])`,
    'gi',
  );
  const violations: WriteDoorViolation[] = [];
  for (const match of source.matchAll(pattern)) {
    const start = match.index ?? 0;
    const line = source.slice(0, start).split('\n').length;
    violations.push({ file: filePath, line, snippet: source.split('\n')[line - 1]!.trim() });
  }
  return violations;
}

/** Pindai seluruh file di bawah `rootDir` dan kumpulkan semua pelanggaran. */
export function scanForModelWriteViolations(
  rootDir: string,
  modelAccessor: string,
  relationField: string | string[],
  allowedFiles: string[],
  rawSqlTableName?: string,
  scopedRelations: ScopedRelation[] = [],
): WriteDoorViolation[] {
  return listSourceFiles(rootDir).flatMap((file) =>
    findModelWriteViolations(
      readFileSync(file, 'utf8'),
      file,
      modelAccessor,
      relationField,
      allowedFiles,
      rawSqlTableName,
      scopedRelations,
    ),
  );
}
