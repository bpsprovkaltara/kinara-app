/**
 * Modul: aktivitas-list.dto.ts
 * Tanggung jawab: Modul sumber app/api/v1/aktivitas/aktivitas-list.dto.ts.
 */

import type { AktivitasProps } from '@/core/entities/Aktivitas';
import type { StatusTautan } from '@/core/services/aktivitas-status-tautan';
import type { KipappDeliverySummary } from '@/core/services/kipapp-kirim';

interface DecimalLike {
  toString(): string;
}

interface AktivitasListRow {
  id: string;
  rkAnggotaId: string | null;
  pegawaiId: string | null;
  statusTautan: StatusTautan;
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
  output: string | null;
  jumlahTarget: DecimalLike | number | string | null;
  satuanTarget: string | null;
  buktiUrl: string | null;
  buktiFilePath: string | null;
  startDate: Date | null;
  dueDate: Date | null;
  completedAt: Date | null;
  rentangNilai: string | null;
  dinilaiById: string | null;
  dinilaiAt: Date | null;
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
    // Relasi menuju tim: RKAnggota → Proyek → RKKetua → Tim
    proyek?: {
      id: string;
      rkKetua?: { timId: string; tim?: { id: string; name: string } | null } | null;
    } | null;
  } | null;
  kegiatan: {
    id: string;
    code: string;
    name: string;
    proyekId: string;
  } | null;
  tautanRkSkp?: AktivitasProps['tautanRkSkp'];
  kipappDelivery?: KipappDeliverySummary | null;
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
    pegawaiId: row.pegawaiId,
    statusTautan: row.statusTautan,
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
    output: row.output,
    jumlahTarget: decimalToNumber(row.jumlahTarget),
    satuanTarget: row.satuanTarget,
    buktiUrl: row.buktiUrl,
    buktiFilePath: row.buktiFilePath,
    startDate: row.startDate,
    dueDate: row.dueDate,
    completedAt: row.completedAt,
    rentangNilai: row.rentangNilai,
    dinilaiById: row.dinilaiById,
    dinilaiAt: row.dinilaiAt,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    // Aktivitas belum tertaut tidak punya RK → `rkAnggota` null; `statusTautan` menjelaskan alasannya.
    rkAnggota: row.rkAnggota
      ? {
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
        }
      : null,
    kegiatan: row.kegiatan,
    // Tim diekstrak dari hierarki RKAnggota → Proyek → RKKetua → Tim
    tim: row.rkAnggota?.proyek?.rkKetua?.tim
      ? { id: row.rkAnggota.proyek.rkKetua.tim.id, name: row.rkAnggota.proyek.rkKetua.tim.name }
      : null,
    ...(row.tautanRkSkp?.length ? { tautanRkSkp: row.tautanRkSkp } : {}),
    ...(row.kipappDelivery !== undefined ? { kipappDelivery: row.kipappDelivery } : {}),
  };
}
