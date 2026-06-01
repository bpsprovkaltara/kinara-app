/**
 * Modul: rk-anggota-list.dto.ts
 * Tanggung jawab: Modul sumber app/api/v1/rk-anggota/rk-anggota-list.dto.ts.
 */

interface RKAnggotaListRow {
  id: string;
  proyekId: string;
  code: string;
  name: string;
  description: string | null;
  status: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  anggota: Array<{
    id: string;
    pegawaiId: string;
    pegawai: {
      id: string;
      namaLengkap: string;
      nip: string;
      jabatan: string;
    };
  }>;
}

export function toRKAnggotaListItemDto(row: RKAnggotaListRow) {
  return {
    id: row.id,
    proyekId: row.proyekId,
    code: row.code,
    name: row.name,
    description: row.description,
    status: row.status,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    anggota: row.anggota.map((anggota) => ({
      id: anggota.id,
      pegawaiId: anggota.pegawaiId,
      pegawai: anggota.pegawai,
    })),
  };
}
