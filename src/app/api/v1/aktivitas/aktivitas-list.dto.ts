/**
 * Modul: aktivitas-list.dto.ts
 * Tanggung jawab: Modul sumber app/api/v1/aktivitas/aktivitas-list.dto.ts.
 */

interface DecimalLike {
  toString(): string;
}

interface AktivitasListRow {
  id: string;
  rkAnggotaId: string;
  kegiatanId: string | null;
  siklusId: string | null;
  kategoriPekerjaanId: string | null;
  code: string;
  name: string;
  description: string | null;
  status: string;
  origin: string;
  approvalStatus: string | null;
  tipePeriode: string;
  jenisAktivitas: string | null;
  jumlahTarget: DecimalLike | number | string | null;
  satuanTarget: string | null;
  buktiUrl: string | null;
  buktiFilePath: string | null;
  startDate: Date | null;
  dueDate: Date | null;
  completedAt: Date | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  rkAnggota: {
    id: string;
    code: string;
    name: string;
    proyekId: string;
    anggota: Array<{
      pegawaiId: string;
      pegawai: {
        id: string;
        namaLengkap: string;
        nip: string;
      };
    }>;
  };
  kegiatan: {
    id: string;
    code: string;
    name: string;
    proyekId: string;
  } | null;
}

function decimalToNumber(value: DecimalLike | number | string | null): number | null {
  if (value === null) return null;
  const numberValue = Number(value.toString());
  return Number.isFinite(numberValue) ? numberValue : null;
}

export function toAktivitasListItemDto(row: AktivitasListRow) {
  return {
    id: row.id,
    rkAnggotaId: row.rkAnggotaId,
    kegiatanId: row.kegiatanId,
    siklusId: row.siklusId,
    kategoriPekerjaanId: row.kategoriPekerjaanId,
    code: row.code,
    name: row.name,
    description: row.description,
    status: row.status,
    origin: row.origin,
    approvalStatus: row.approvalStatus,
    tipePeriode: row.tipePeriode,
    jenisAktivitas: row.jenisAktivitas,
    jumlahTarget: decimalToNumber(row.jumlahTarget),
    satuanTarget: row.satuanTarget,
    buktiUrl: row.buktiUrl,
    buktiFilePath: row.buktiFilePath,
    startDate: row.startDate,
    dueDate: row.dueDate,
    completedAt: row.completedAt,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    rkAnggota: {
      rkAnggotaId: row.rkAnggotaId,
      rkAnggota: {
        id: row.rkAnggota.id,
        code: row.rkAnggota.code,
        name: row.rkAnggota.name,
        proyekId: row.rkAnggota.proyekId,
        anggota: row.rkAnggota.anggota.map((anggota) => ({
          pegawaiId: anggota.pegawaiId,
          pegawai: anggota.pegawai,
        })),
      },
    },
    kegiatan: row.kegiatan,
  };
}
