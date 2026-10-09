/**
 * Graf KIPAPP sintetis untuk test M1. Bentuk baris `rk_proyek` meniru capture lokal
 * `/api/v1/rk/proyek` (31 key) tanpa membawa nama/NIP asli — ini bentuk anonimisasinya.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { noFence, runEntries } from '@/application/services/kipapp/kipapp-entry';
import { proyekHandler } from '@/application/services/kipapp/kipapp-scope-proyek';
import { timMatriksHandler } from '@/application/services/kipapp/kipapp-scope-tim-matriks';
import { seedJabatanKipapp } from '../../../prisma/seeds/jabatan-kipapp-mapping';
import { seedWilayahKaltara } from '../../../prisma/seeds/wilayah-kaltara';
import { seedMenaraEmployees } from './seed-menara-employees';

/** Key persis response `/api/v1/rk/proyek` pada capture lokal, urutan sumber. */
export const RK_PROYEK_CAPTURE_KEYS = [
  'periodeid', 'tahun', 'wilayahid', 'kodewilayah', 'namawilayah', 'unitkerjaid', 'kodeunitkerja', 'namaunitkerja',
  'rkketuaid', 'isUsedSasaran', 'isUsedIndikator', 'isused', 'rencanakinerjaketua', 'proyekid', 'namaproyek',
  'timkerjaid', 'namatimkerja', 'pegawaiidketua', 'niplamaketua', 'nipbaruketua', 'namaketua', 'timkerjaidlevel2',
  'namatimkerjalevel2', 'anggotaid', 'pegawaiid', 'niplama', 'nipbaru', 'namapegawai', 'rkproyekid', 'rktimid',
  'rencanakinerja',
] as const;

/** DB kinara_test tidak di-reset antar run, jadi ID sintetis wajib unik per run (9 digit). */
export function runPrefix(): string {
  return `${Date.now() % 10_000_000}`.padStart(7, '0') + `${Math.floor(Math.random() * 90) + 10}`;
}

export function buildM1Graph(prefix = runPrefix()) {
  const nip = (i: number) => `1990${prefix.padStart(10, '0')}${String(i).padStart(4, '0')}`;
  const ids = {
    tim1: `${prefix}11`, tim2: `${prefix}12`,
    rkKetua1: `${prefix}21`, rkKetua2: `${prefix}22`,
    proyek1: `${prefix}31`, proyek2: `${prefix}32`,
  };
  const pegawai = [0, 1, 2].map((i) => ({ pegawaiid: `${prefix}4${i}`, nipbaru: nip(i), nama: `Pegawai Uji ${prefix}-${i}` }));
  const anggotaId = (level: 1 | 2, i: number) => `${prefix}5${level}${i}`;
  const org = { periodeid: 8, tahun: 2026, kodewilayah: '6500', unitkerjaid: '100' };

  const timMatriks = ([1, 2] as const).map((level) => ({
    timkerjaid: level === 1 ? ids.tim1 : ids.tim2,
    namatim: `Tim Uji ${prefix} L${level}`,
    leveltim: level,
    ...org,
    anggota: pegawai.map((p, i) => ({
      ...p,
      isketua: i === level - 1 ? 1 : 0,
      rencanakinerja: i === level - 1
        ? [{ id: `${prefix}6${level}`, rencanakinerja: `RK Ketua Uji ${prefix} ${level}`, rkketuaid: level === 1 ? ids.rkKetua1 : ids.rkKetua2 }]
        : [],
    })),
  }));

  const proyek = ([1, 2] as const).map((level) => ({
    proyekid: level === 1 ? ids.proyek1 : ids.proyek2,
    namaproyek: `Proyek Uji ${prefix} ${level}`,
    rkketuaid: level === 1 ? ids.rkKetua1 : ids.rkKetua2,
    rencanakinerjaketua: `RK Ketua Uji ${prefix} ${level}`,
    timkerjaid: level === 1 ? ids.tim1 : ids.tim2,
    namatim: `Tim Uji ${prefix} L${level}`,
    ...org,
    anggota: pegawai.map((p, i) => ({ anggotaid: anggotaId(level, i), pegawaiid: p.pegawaiid, nipbaru: p.nipbaru, nama: p.nama, isadmin: 0 })),
  }));

  /** Baris `/rk/proyek`; level 2 meniru capture: `rktimid` dan `timkerjaidlevel2` null. */
  function rkRow(o: { rkproyekid: string; pegawai: number; level?: 1 | 2; rencanakinerja?: string }) {
    const level = o.level ?? 1;
    const p = pegawai[o.pegawai];
    const ketua = pegawai[level - 1];
    return {
      periodeid: 8, tahun: 2026, wilayahid: '6500_11', kodewilayah: '6500', namawilayah: 'Kalimantan Utara',
      unitkerjaid: '100', kodeunitkerja: '6500', namaunitkerja: 'BPS Provinsi Kalimantan Utara',
      rkketuaid: level === 1 ? ids.rkKetua1 : ids.rkKetua2, isUsedSasaran: 0, isUsedIndikator: 0, isused: 0,
      rencanakinerjaketua: `RK Ketua Uji ${prefix} ${level}`,
      proyekid: level === 1 ? ids.proyek1 : ids.proyek2, namaproyek: `Proyek Uji ${prefix} ${level}`,
      timkerjaid: level === 1 ? ids.tim1 : ids.tim2, namatimkerja: `Tim Uji ${prefix} L${level}`,
      pegawaiidketua: ketua.pegawaiid, niplamaketua: '', nipbaruketua: ketua.nipbaru, namaketua: ketua.nama,
      timkerjaidlevel2: level === 1 ? ids.tim2 : null, namatimkerjalevel2: level === 1 ? `Tim Uji ${prefix} L2` : null,
      anggotaid: anggotaId(level, o.pegawai), pegawaiid: p.pegawaiid, niplama: '', nipbaru: p.nipbaru, namapegawai: p.nama,
      rkproyekid: o.rkproyekid, rktimid: level === 1 ? `${o.rkproyekid}9` : null,
      rencanakinerja: o.rencanakinerja ?? `RK Anggota ${o.rkproyekid}`,
    };
  }

  return { prefix, ids, pegawai, timMatriks, proyek, rkRow, anggotaId };
}

export type M1Graph = ReturnType<typeof buildM1Graph>;

/** Menyiapkan prasyarat rk_proyek sesuai urutan bootstrap: Menara → tim_matriks → proyek. */
export async function seedM1Graph(prisma: PrismaClient, graph: M1Graph): Promise<void> {
  await seedWilayahKaltara(prisma);
  await seedJabatanKipapp(prisma);
  await seedMenaraEmployees(prisma, graph.pegawai);
  const tim = await runEntries(prisma, timMatriksHandler, graph.timMatriks, noFence);
  const proyek = await runEntries(prisma, proyekHandler, graph.proyek, noFence);
  if (tim.status !== 'OK' || proyek.status !== 'OK') {
    throw new Error(`Seed graf M1 gagal: ${JSON.stringify([tim.errorDetails, proyek.errorDetails])}`);
  }
}
