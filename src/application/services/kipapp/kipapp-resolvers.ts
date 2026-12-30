/**
 * Modul: resolver & writer graf KIPAPP bersama (spec M1 §4.1).
 * Semua fungsi berjalan di dalam transaksi entri. Kepemilikan baris ditentukan per
 * entitas lewat anchor ID KIPAPP; kode deterministik hanya kode tampilan. Field lokal
 * (status, description, sortOrder, target) tidak pernah direset saat menyegarkan.
 */

import {
  JenisSatker,
  JenisWilayah,
  type Prisma,
} from '@/infrastructure/database/prisma/generated-client';
import {
  KipappEntryError,
  record,
  tombstoneError,
  type EntityCounters,
  type Tx,
} from '@/application/services/kipapp/kipapp-entry';
import {
  addTeamMembership,
  changeTeamMembershipRole,
  removeTeamMembership,
  setTeamMembershipSource,
  type TeamMembershipRecord,
} from '@/application/services/team-membership-writer';
import {
  recordTimMembershipChange,
  type RecordTimTeamChangeInput,
} from '@/application/services/sync-api/tim-membership-change-writer';
import { lockTimRowByKipappId } from '@/application/services/sync-api/tim-row-lock';

const NAME_MAX = 500;
const DEFAULT_KIPAPP_UNIT_KERJA_ID = '100';
const DEFAULT_KODE_WILAYAH = '6500';
const DEFAULT_UNIT_KERJA_CODE = 'BPS-KALTARA';

/**
 * Event perubahan level TIM yang DIBUFFER (belum dicatat ke feed changes),
 * dipakai `upsertTim` dan `kipapp-scope-tim-matriks.ts` (review independen,
 * issue #58 — deadlock regresi sama dengan issue #57, lihat komentar
 * `upsertTim` untuk alasannya).
 */
export type PendingTeamChangeEvent = RecordTimTeamChangeInput;

/**
 * Satu event perubahan keanggotaan yang DIBUFFER (belum dicatat ke feed changes),
 * dipakai `upsertAnggotaTim`/`endMissingKipappMemberships` dan `kipapp-scope-tim-matriks.ts`
 * (review P2, issue #57): lihat komentar `upsertAnggotaTim` di bawah untuk alasan kenapa
 * event tidak dicatat segera di modul ini.
 */
export interface PendingMembershipChangeEvent {
  changeType: Parameters<typeof recordTimMembershipChange>[1]['changeType'];
  membership: TeamMembershipRecord;
}

/** Nama mengikuti batas `VarChar(500)` schema. */
export function clipName(value: string): string {
  return value.slice(0, NAME_MAX);
}

function parseIntOr(value: unknown, fallback: number): number {
  if (value === undefined || value === null || value === '') return fallback;
  const n = typeof value === 'number' ? value : parseInt(String(value), 10);
  // Hanya int4 valid yang diterima; selain itu pakai fallback.
  return Number.isInteger(n) && n >= -2147483648 && n <= 2147483647 ? n : fallback;
}

function hierarchyConflict(message: string): KipappEntryError {
  return new KipappEntryError('HIERARCHY_CONFLICT', `${message}; selesaikan secara eksplisit`);
}

export async function resolvePeriode(tx: Tx, entry: { periodeid?: unknown; tahun?: unknown }, c: EntityCounters) {
  // Default dari importer lama dipertahankan: payload tim_matriks tidak membawa metadata periode.
  const kipappPeriodeId = parseIntOr(entry.periodeid, 8);
  const year = parseIntOr(entry.tahun, new Date().getFullYear());

  const anchored = await tx.periodeKinerja.findUnique({ where: { kipappPeriodeId } });
  if (anchored?.deletedAt) throw tombstoneError('PeriodeKinerja', kipappPeriodeId);
  if (anchored) {
    record(c, 'skipped');
    return anchored;
  }

  const byYear = await tx.periodeKinerja.findFirst({ where: { year, deletedAt: null } });
  if (byYear) {
    if (byYear.kipappPeriodeId !== null) {
      throw new KipappEntryError(
        'OWNERSHIP_CONFLICT',
        `Periode tahun ${year} sudah tertaut ke periode KIPAPP ${byYear.kipappPeriodeId}, bukan ${kipappPeriodeId}`,
      );
    }
    // Crosswalk tahun hanya mengisi anchor; status/isActive periode lokal tidak diubah.
    const linked = await tx.periodeKinerja.update({ where: { id: byYear.id }, data: { kipappPeriodeId } });
    record(c, 'updated');
    return linked;
  }

  const created = await tx.periodeKinerja.create({
    data: {
      name: `Tahun ${year}`,
      year,
      startDate: new Date(`${year}-01-01`),
      endDate: new Date(`${year}-12-31`),
      status: 'AKTIF',
      isActive: true,
      kipappPeriodeId,
    },
  });
  record(c, 'inserted');
  return created;
}

export async function resolveOrganisasi(
  tx: Tx,
  entry: { kodewilayah?: string; unitkerjaid?: string; kodeunitkerja?: string; namaunitkerja?: string },
  c: EntityCounters,
) {
  const kodeBps = entry.kodewilayah ?? DEFAULT_KODE_WILAYAH;
  let wilayah = await tx.wilayah.findUnique({ where: { kodeBps } });
  if (wilayah?.deletedAt) throw tombstoneError('Wilayah', kodeBps);
  if (!wilayah) {
    wilayah = await tx.wilayah.create({
      data: { kodeBps, nama: 'Kalimantan Utara', jenis: JenisWilayah.PROVINSI, kipappWilayahId: `${kodeBps}_11` },
    });
    record(c, 'inserted');
  } else {
    record(c, 'skipped');
  }

  const kipappUnitKerjaId = entry.unitkerjaid ?? DEFAULT_KIPAPP_UNIT_KERJA_ID;
  const existing = await tx.unitKerja.findUnique({ where: { kipappUnitKerjaId } });
  if (existing?.deletedAt) throw tombstoneError('UnitKerja', kipappUnitKerjaId);

  // Satker provinsi di Kinara berkode `BPS-KALTARA`, sedangkan KIPAPP menyebutnya `92000`: tanpa
  // mencoba kode lokal, satker yang sama dibuat dua kali atau menabrak kode unik. Hanya mengisi anchor kosong.
  if (!existing) {
    const localCode = kipappUnitKerjaId === DEFAULT_KIPAPP_UNIT_KERJA_ID ? DEFAULT_UNIT_KERJA_CODE : undefined;
    const findByCode = (code?: string) =>
      code ? tx.unitKerja.findFirst({ where: { code, deletedAt: null } }) : null;
    const byCode = (await findByCode(entry.kodeunitkerja)) ?? (await findByCode(localCode));
    if (byCode) {
      if (byCode.kipappUnitKerjaId !== null) {
        throw new KipappEntryError(
          'OWNERSHIP_CONFLICT',
          `UnitKerja kode ${byCode.code} sudah tertaut ke ID KIPAPP ${byCode.kipappUnitKerjaId}, bukan ${kipappUnitKerjaId}`,
        );
      }
      const linked = await tx.unitKerja.update({
        where: { id: byCode.id },
        data: { kipappUnitKerjaId, ...(byCode.wilayahId ? {} : { wilayahId: wilayah.id }) },
      });
      record(c, 'updated');
      return { wilayah, unitKerja: linked };
    }
  }

  if (!existing) {
    // Nama dan jenis bawaan di bawah hanya benar untuk satker provinsi; satker lain harus ditautkan dulu.
    if (kipappUnitKerjaId !== DEFAULT_KIPAPP_UNIT_KERJA_ID || kodeBps !== DEFAULT_KODE_WILAYAH) {
      throw new KipappEntryError(
        'PARENT_MISSING',
        `Satker KIPAPP ${kipappUnitKerjaId} (wilayah ${kodeBps}) belum tertaut ke Unit Kerja di Kinara; impor satker ini belum didukung`,
      );
    }
    const code = entry.kodeunitkerja ?? DEFAULT_UNIT_KERJA_CODE;
    const unitKerja = await tx.unitKerja.create({
      data: {
        name: entry.namaunitkerja ?? 'BPS Provinsi Kalimantan Utara',
        code,
        slug: `kipapp-${code.toLowerCase()}`,
        kipappUnitKerjaId,
        kodeBps: code,
        jenisSatker: JenisSatker.PROVINSI,
        wilayahId: wilayah.id,
      },
    });
    record(c, 'inserted');
    return { wilayah, unitKerja };
  }

  if (existing.wilayahId && existing.wilayahId !== wilayah.id) {
    throw hierarchyConflict(`UnitKerja KIPAPP ${kipappUnitKerjaId} sudah tertaut ke wilayah lain`);
  }
  // Nama UnitKerja milik Menara/lokal: hanya dipakai saat create, tidak disegarkan.
  if (existing.wilayahId) {
    record(c, 'skipped');
    return { wilayah, unitKerja: existing };
  }
  const unitKerja = await tx.unitKerja.update({ where: { id: existing.id }, data: { wilayahId: wilayah.id } });
  record(c, 'updated');
  return { wilayah, unitKerja };
}

export type PegawaiRef = {
  kipappPegawaiId: string;
  nip: string;
  nama?: string;
  jabatanId?: string | null;
  gelarDepan?: string | null;
  gelarBelakang?: string | null;
};

export function isNip18(nip: string): boolean {
  return /^\d{18}$/.test(nip);
}

/**
 * Pegawai tidak pernah dibuat oleh KIPAPP: harus sudah ada dari Menara.
 * Pengecualian pengaitan NIP hanya mengisi anchor + field profil KIPAPP terbatas.
 */
export async function resolvePegawai(tx: Tx, ref: PegawaiRef, c: EntityCounters) {
  const anchored = await tx.pegawai.findUnique({ where: { kipappPegawaiId: ref.kipappPegawaiId } });
  if (anchored?.deletedAt) throw tombstoneError('Pegawai', ref.kipappPegawaiId);
  if (anchored) {
    record(c, 'skipped');
    return anchored;
  }

  const byNip = isNip18(ref.nip) ? await tx.pegawai.findFirst({ where: { nip: ref.nip, deletedAt: null } }) : null;
  if (!byNip) {
    const identitas = isNip18(ref.nip) ? `NIP ${ref.nip}` : `ID KIPAPP ${ref.kipappPegawaiId}, tanpa NIP valid`;
    throw new KipappEntryError('PEGAWAI_UNRESOLVED', `${ref.nama?.trim() || 'Pegawai'} (${identitas}) belum terdaftar di Kinara`);
  }
  // KIPAPP memberi satu orang lebih dari satu `pegawaiid`; NIP 18 digit yang menentukan orangnya.
  // Tautan pertama dipertahankan supaya tidak bolak-balik antar-impor.
  if (byNip.kipappPegawaiId !== null) {
    record(c, 'skipped');
    return byNip;
  }
  // NIP, role, atasan, dan identitas utama Menara sengaja tidak disentuh.
  const linked = await tx.pegawai.update({
    where: { id: byNip.id },
    data: {
      kipappPegawaiId: ref.kipappPegawaiId,
      jabatanId: ref.jabatanId ?? undefined,
      gelarDepan: ref.gelarDepan ?? undefined,
      gelarBelakang: ref.gelarBelakang ?? undefined,
    },
  });
  record(c, 'updated');
  return linked;
}

/**
 * Untuk anggota tim/proyek: pegawai belum terdaftar dicatat ke `unregistered` dan dilewati (`null`),
 * supaya satu orang tidak menggagalkan seluruh entri. Aman ditangkap di dalam transaksi karena
 * galatnya dilempar sebelum ada write; galat lain tetap menggagalkan entri.
 */
export async function resolveRegisteredPegawai(tx: Tx, ref: PegawaiRef, c: EntityCounters, unregistered: Set<string>) {
  try {
    return await resolvePegawai(tx, ref, c);
  } catch (error) {
    if (!(error instanceof KipappEntryError) || error.code !== 'PEGAWAI_UNRESOLVED') throw error;
    unregistered.add(error.message);
    return null;
  }
}

/** Nama non-kosong dari payload. String kosong tidak menimpa dan tidak dipakai saat buat. */
function providedTimName(name?: string): string | undefined {
  if (!name || name.trim() === '') return undefined;
  return name;
}

export async function upsertTim(
  tx: Tx,
  input: {
    kipappTimId: string;
    name?: string;
    fallbackName: string;
    level?: number;
    unitKerjaId: string;
    periodeId: string;
    /**
     * true (bawaan, daftar tim resmi): nama payload mengganti nama yang ada.
     * false (scope proyek): nama hanya diisi saat tim baru dibuat.
     */
    overwriteName?: boolean;
  },
  c: EntityCounters,
  pendingTeamChanges: PendingTeamChangeEvent[],
) {
  // Kunci baris tim (bila sudah ada) SEBELUM membaca/membandingkan dan sebelum
  // roster ditulis — termasuk saat tim tidak berubah (no-op). Tanpa kunci ini
  // hapus tim bisa commit di tengah impor lalu anggota baru tercatat TAMBAH
  // SESUDAH TIM_DIHAPUS (FK anggota_tim→tim hanya FOR KEY SHARE, tidak bentrok
  // dengan UPDATE deleted_at), dan `existing` bisa basi terhadap rename
  // konkuren. Urutan lock: tim → anggota_tim → kursor (`tim-row-lock.ts`).
  await lockTimRowByKipappId(tx, input.kipappTimId);
  const existing = await tx.tim.findUnique({ where: { kipappTimId: input.kipappTimId } });
  if (existing?.deletedAt) throw tombstoneError('Tim', input.kipappTimId);
  if (!existing) {
    const tim = await tx.tim.create({
      data: {
        name: providedTimName(input.name) ?? input.fallbackName,
        kipappTimId: input.kipappTimId,
        kipappLevel: input.level,
        unitKerjaId: input.unitKerjaId,
        periodeId: input.periodeId,
        isActive: true,
      },
    });
    record(c, 'inserted');
    return tim;
  }

  if (
    (existing.unitKerjaId && existing.unitKerjaId !== input.unitKerjaId) ||
    (existing.periodeId && existing.periodeId !== input.periodeId)
  ) {
    throw hierarchyConflict(`Tim KIPAPP ${input.kipappTimId} sudah tertaut ke unit kerja/periode lain`);
  }
  const data: Prisma.TimUncheckedUpdateInput = {};
  const nextName = providedTimName(input.name);
  if ((input.overwriteName ?? true) && nextName && nextName !== existing.name) data.name = nextName;
  if (input.level !== undefined && input.level !== existing.kipappLevel) data.kipappLevel = input.level;
  if (!existing.unitKerjaId) data.unitKerjaId = input.unitKerjaId;
  if (!existing.periodeId) data.periodeId = input.periodeId;
  if (Object.keys(data).length === 0) {
    record(c, 'skipped');
    return existing;
  }
  const tim = await tx.tim.update({ where: { id: existing.id }, data });
  record(c, 'updated');

  // Issue #58 AC1: nama/unit kerja/periode tim adalah field konsumen-visible
  // — bila BENAR berubah (termasuk pengisian pertama null → nilai, satu-
  // satunya jalan unitKerjaId/periodeId "berubah" lewat impor ini, lihat
  // guard konflik kepemilikan di atas), catat satu entri TIM_DIUBAH per
  // keanggotaan tim ini (aktif maupun berakhir). kipappLevel sengaja TIDAK diikutkan — bukan
  // field yang dilihat konsumen Sync API (tidak ada di ringkasan tim Sync API).
  //
  // Event DIBUFFER (`pendingTeamChanges.push`), BUKAN dicatat segera lewat
  // `recordTimTeamChange` di sini — review independen, issue #58: mencatat
  // segera akan mengunci kursor singleton untuk SETIAP keanggotaan tim
  // ini SEBELUM roster loop (`kipapp-scope-tim-matriks.ts`) sempat mengunci
  // baris anggota yang akan ditulisnya sendiri (`upsertAnggotaTim`). Itu
  // persis pola deadlock issue #57: kursor terkunci sebelum baris anggota —
  // terbalik dari jalur manual (baris dulu, baru kursor) — berisiko circular
  // wait/deadlock nyata (PostgreSQL 40P01) dengan transaksi manual konkuren.
  // `kipapp-scope-tim-matriks.ts` mencatat seluruh `pendingTeamChanges`
  // SETELAH semua mutasi domain roster selesai, sama seperti `pendingEvents`
  // keanggotaan — lihat `tests/integration/kipapp/tim-team-changed-import-lock-order.test.ts`.
  const teamFieldsChanged =
    existing.name !== tim.name ||
    existing.unitKerjaId !== tim.unitKerjaId ||
    existing.periodeId !== tim.periodeId;
  if (teamFieldsChanged) {
    pendingTeamChanges.push({ changeType: 'TIM_DIUBAH', timId: tim.id });
  }

  return tim;
}

/**
 * Keanggotaan di payload dibuka atau disegarkan; status lapangan dan catatan tidak diubah.
 * Setiap mutasi nyata (buka, atau ubah sumber/peran) ikut dicatat ke feed changes Sync API
 * (issue #57 AC1-AC3): tim_matriks dibatasi dua sumber kebenaran untuk AnggotaTim (`sumber`,
 * `isKetua`), dan enum `SyncTimMembershipChangeType` tidak punya nilai terpisah untuk
 * "sumber diadopsi dari manual" (hanya TAMBAH/KELUAR/UBAH_PERAN/UBAH_STATUS, lihat
 * `schema.prisma`) — menambah nilai enum baru berarti migration skema, di luar scope minimum
 * issue ini, jadi "berubah sumber" dan "berubah peran" dari impor SENGAJA berbagi changeType
 * UBAH_PERAN (satu entri per mutasi, bukan dua, memakai state akhir setelah kedua kemungkinan
 * tulis). Konsumen tetap bisa membedakannya dari field `sumber`/`isKetua` pada `membership`
 * di entri itu sendiri (state lengkap selalu disertakan).
 *
 * Event TIDAK dicatat segera di sini (`pendingEvents.push`, bukan `recordTimMembershipChange`
 * langsung) — review P2 issue #57: mencatat segera per anggota di dalam loop roster berarti
 * kursor singleton (`sync_tim_membership_change_cursor`) terkunci sejak anggota PERTAMA,
 * padahal loop masih perlu mengunci baris anggota berikutnya. Jalur manual
 * (`PrismaAnggotaTimRepository`) selalu mengunci baris membership dulu baru kursor (satu baris
 * per transaksi) — dua urutan yang terbalik ini bisa membentuk circular wait/deadlock nyata
 * (PostgreSQL 40P01) antara transaksi impor dan transaksi manual yang berjalan konkuren.
 * `kipapp-scope-tim-matriks.ts` mencatat seluruh `pendingEvents` SETELAH semua mutasi domain
 * roster tim ini selesai, sehingga kursor baru pernah dikunci setelah semua baris anggota tim
 * ini sudah berhasil dikunci/ditulis — lihat `tests/integration/kipapp/tim-matriks-import-lock-order.test.ts`.
 */
export async function upsertAnggotaTim(
  tx: Tx,
  timId: string,
  pegawaiId: string,
  isKetua: boolean,
  c: EntityCounters,
  pendingEvents: PendingMembershipChangeEvent[],
) {
  const existing = await tx.anggotaTim.findFirst({ where: { timId, pegawaiId, deletedAt: null } });
  if (!existing) {
    // Impor KIPAPP tim_matriks: sumber eksplisit KIPAPP, bukan bawaan MANUAL
    // pintu tulis (ADR 0003) — dipakai backfill migrasi untuk membedakan
    // asal keanggotaan lama, dan tetap benar untuk baris baru lewat sync.
    const created = await addTeamMembership(tx, { timId, pegawaiId, isKetua, sumber: 'KIPAPP' });
    pendingEvents.push({ changeType: 'TAMBAH', membership: created });
    record(c, 'inserted');
    return;
  }
  let latest: TeamMembershipRecord = existing;
  let changed = false;
  if (existing.sumber === 'MANUAL') {
    latest = await setTeamMembershipSource(tx, existing.id, 'KIPAPP');
    changed = true;
  }
  if (existing.isKetua !== isKetua) {
    latest = await changeTeamMembershipRole(tx, existing.id, isKetua);
    changed = true;
  }
  if (changed) {
    pendingEvents.push({ changeType: 'UBAH_PERAN', membership: latest });
  }
  record(c, changed ? 'updated' : 'skipped');
}

/** Akhiri keanggotaan aktif asal KIPAPP yang tidak ada di daftar; tambahan MANUAL dibiarkan. */
export async function endMissingKipappMemberships(
  tx: Tx,
  timId: string,
  presentPegawaiIds: Set<string>,
  c: EntityCounters,
  pendingEvents: PendingMembershipChangeEvent[],
) {
  const active = await tx.anggotaTim.findMany({ where: { timId, deletedAt: null } });
  for (const row of active) {
    if (presentPegawaiIds.has(row.pegawaiId) || row.sumber !== 'KIPAPP') continue;
    const removed = await removeTeamMembership(tx, row.id);
    pendingEvents.push({ changeType: 'KELUAR', membership: removed });
    record(c, 'updated');
  }
}

/**
 * IKU stub memenuhi FK wajib `RKKetua.ikuId` tanpa melonggarkan schema.
 * Nama fallback hanya dipakai saat create; tidak pernah menimpa nama sumber.
 */
export async function ensureRkKetuaChain(
  tx: Tx,
  input: { kipappRkKetuaId: string; name?: string; fallbackName: string; timId: string; periodeId: string; unitKerjaId: string },
  c: EntityCounters,
) {
  const id = input.kipappRkKetuaId;
  const name = input.name ? clipName(input.name) : undefined;
  const createName = name ?? clipName(input.fallbackName);

  let iku = await tx.iKU.findUnique({ where: { kipappRkKetuaId: id } });
  if (iku?.deletedAt) throw tombstoneError('IKU stub', id);
  if (!iku) {
    iku = await tx.iKU.create({
      data: {
        periodeId: input.periodeId,
        timId: input.timId,
        unitKerjaId: input.unitKerjaId,
        code: `IKU-KIPAPP-${id}`,
        name: createName,
        target: 100,
        kipappRkKetuaId: id,
      },
    });
    record(c, 'inserted');
  } else {
    if (
      (iku.timId && iku.timId !== input.timId) ||
      iku.periodeId !== input.periodeId ||
      (iku.unitKerjaId && iku.unitKerjaId !== input.unitKerjaId)
    ) {
      throw hierarchyConflict(`IKU stub RK Ketua KIPAPP ${id} tertaut ke tim/periode/unit kerja lain`);
    }
    if (name && name !== iku.name) {
      iku = await tx.iKU.update({ where: { id: iku.id }, data: { name } });
      record(c, 'updated');
    } else {
      record(c, 'skipped');
    }
  }

  const existing = await tx.rKKetua.findUnique({ where: { kipappRkKetuaId: id } });
  if (existing?.deletedAt) throw tombstoneError('RK Ketua', id);
  if (!existing) {
    const created = await tx.rKKetua.create({
      data: { ikuId: iku.id, timId: input.timId, code: `RKK-${id}`, name: createName, kipappRkKetuaId: id },
    });
    record(c, 'inserted');
    return created;
  }
  if (existing.ikuId !== iku.id || existing.timId !== input.timId) {
    throw hierarchyConflict(`RK Ketua KIPAPP ${id} tertaut ke IKU/tim lain`);
  }
  if (name && name !== existing.name) {
    const updated = await tx.rKKetua.update({ where: { id: existing.id }, data: { name } });
    record(c, 'updated');
    return updated;
  }
  record(c, 'skipped');
  return existing;
}

export async function upsertProyek(tx: Tx, input: { kipappProyekId: string; name: string; rkKetuaId: string }, c: EntityCounters) {
  const name = clipName(input.name);
  const existing = await tx.proyek.findUnique({ where: { kipappProyekId: input.kipappProyekId } });
  if (existing?.deletedAt) throw tombstoneError('Proyek', input.kipappProyekId);
  if (!existing) {
    const created = await tx.proyek.create({
      data: {
        rkKetuaId: input.rkKetuaId,
        code: `PRY-KIPAPP-${input.kipappProyekId}`,
        name,
        kipappProyekId: input.kipappProyekId,
        status: 'BERJALAN',
      },
    });
    record(c, 'inserted');
    return created;
  }
  // Perpindahan induk tidak dilakukan diam-diam: aktivitas dan hak akses ikut terdampak.
  if (existing.rkKetuaId !== input.rkKetuaId) throw hierarchyConflict(`Proyek KIPAPP ${input.kipappProyekId} tertaut ke RK Ketua lain`);
  if (name === existing.name) {
    record(c, 'skipped');
    return existing;
  }
  const updated = await tx.proyek.update({ where: { id: existing.id }, data: { name } });
  record(c, 'updated');
  return updated;
}

/** Field sumber PIC hanya `isPrimary`; `peran`/`catatan` lokal tidak ditimpa. Satu PIC utama per proyek. */
export async function upsertProyekPic(tx: Tx, proyekId: string, pegawaiId: string, isPrimary: boolean, c: EntityCounters) {
  // Demosi dulu: indeks unik parsial membatasi satu PIC utama per proyek, jadi PIC utama lama
  // harus turun sebelum yang baru dibuat/dipromosikan.
  if (isPrimary) {
    const demoted = await tx.proyekPIC.updateMany({
      where: { proyekId, pegawaiId: { not: pegawaiId }, isPrimary: true },
      data: { isPrimary: false },
    });
    c.updated += demoted.count;
  }
  const existing = await tx.proyekPIC.findUnique({ where: { proyekId_pegawaiId: { proyekId, pegawaiId } } });
  if (!existing) {
    await tx.proyekPIC.create({ data: { proyekId, pegawaiId, isPrimary, peran: isPrimary ? 'PIC' : 'Anggota' } });
    record(c, 'inserted');
  } else if (existing.isPrimary !== isPrimary) {
    await tx.proyekPIC.update({ where: { id: existing.id }, data: { isPrimary } });
    record(c, 'updated');
  } else {
    record(c, 'skipped');
  }
}
