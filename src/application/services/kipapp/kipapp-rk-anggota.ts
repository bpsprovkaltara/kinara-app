/**
 * Modul: writer RK Anggota dari baris KIPAPP `/rk/proyek` (spec M1 §4.1–§4.2, §4.6).
 * Identitas = `rkproyekid` di `AnggotaRKAnggota.kipappRkId`; kepemilikan RK dibuktikan
 * oleh association aktif itu, bukan oleh kode RK.
 */

import type { RkProyekEntry } from '@/shared/validations/kipapp.validation';
import {
  KipappEntryError,
  record,
  tombstoneError,
  type EntityCounters,
  type Tx,
} from '@/application/services/kipapp/kipapp-entry';
import { clipName, resolvePegawai } from '@/application/services/kipapp/kipapp-resolvers';

export function rkAnggotaCode(rkproyekid: string): string {
  return `RKA-KIPAPP-${rkproyekid}`;
}

/** Memverifikasi induk tersimpan lalu create/refresh satu RK; tidak membuat stub hierarki. */
export async function upsertRkFromRow(tx: Tx, row: RkProyekEntry, c: EntityCounters) {
  const proyek = await tx.proyek.findUnique({
    where: { kipappProyekId: row.proyekid },
    include: { rkKetua: { include: { tim: true } } },
  });
  if (!proyek) {
    throw new KipappEntryError(
      'PARENT_MISSING',
      `Proyek KIPAPP ${row.proyekid} belum diimpor; jalankan scope tim_matriks lalu proyek lebih dahulu`,
    );
  }
  if (proyek.deletedAt || proyek.rkKetua.deletedAt || proyek.rkKetua.tim.deletedAt) {
    throw tombstoneError('Induk RK (Proyek/RK Ketua/Tim) untuk Proyek', row.proyekid);
  }
  if (proyek.rkKetua.kipappRkKetuaId !== row.rkketuaid) {
    throw new KipappEntryError('HIERARCHY_CONFLICT', `Proyek KIPAPP ${row.proyekid} tersimpan di bawah RK Ketua lain, bukan ${row.rkketuaid}`);
  }
  // `timkerjaidlevel2` tidak dipakai sebagai induk: hanya timkerjaid yang wajib cocok.
  if (proyek.rkKetua.tim.kipappTimId !== row.timkerjaid) {
    throw new KipappEntryError('HIERARCHY_CONFLICT', `Proyek KIPAPP ${row.proyekid} tersimpan di bawah tim lain, bukan ${row.timkerjaid}`);
  }

  const pegawai = await resolvePegawai(tx, { kipappPegawaiId: row.pegawaiid, nip: row.nipbaru ?? '' }, c);
  const name = clipName(row.rencanakinerja);

  const association = await tx.anggotaRKAnggota.findUnique({
    where: { kipappRkId: row.rkproyekid },
    include: { rkAnggota: true },
  });
  if (association) {
    if (association.deletedAt || association.rkAnggota.deletedAt) throw tombstoneError('RK Anggota', row.rkproyekid);
    if (association.rkAnggota.proyekId !== proyek.id) {
      throw new KipappEntryError('HIERARCHY_CONFLICT', `RK KIPAPP ${row.rkproyekid} tertaut ke Proyek lain; selesaikan secara eksplisit`);
    }
    if (association.pegawaiId !== pegawai.id) {
      throw new KipappEntryError('OWNERSHIP_CONFLICT', `RK KIPAPP ${row.rkproyekid} sudah tertaut ke pegawai lain`);
    }
    let rkAnggota = association.rkAnggota;
    if (rkAnggota.name !== name) {
      rkAnggota = await tx.rKAnggota.update({ where: { id: rkAnggota.id }, data: { name } });
      record(c, 'updated');
    } else {
      record(c, 'skipped');
    }
    if (association.kipappAnggotaId !== row.anggotaid) {
      await tx.anggotaRKAnggota.update({ where: { id: association.id }, data: { kipappAnggotaId: row.anggotaid } });
      record(c, 'updated');
    } else {
      record(c, 'skipped');
    }
    return rkAnggota;
  }

  const code = rkAnggotaCode(row.rkproyekid);
  const clash = await tx.rKAnggota.findFirst({ where: { proyekId: proyek.id, code, deletedAt: null } });
  if (clash) {
    throw new KipappEntryError('OWNERSHIP_CONFLICT', `RK lokal berkode ${code} sudah ada tanpa tautan KIPAPP; tidak diambil alih`);
  }
  const rkAnggota = await tx.rKAnggota.create({ data: { proyekId: proyek.id, code, name, status: 'DRAFT' } });
  record(c, 'inserted');
  await tx.anggotaRKAnggota.create({
    data: { rkAnggotaId: rkAnggota.id, pegawaiId: pegawai.id, kipappRkId: row.rkproyekid, kipappAnggotaId: row.anggotaid },
  });
  record(c, 'inserted');
  return rkAnggota;
}
