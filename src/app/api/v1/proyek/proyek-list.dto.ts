/**
 * Modul: proyek-list.dto.ts
 * Tanggung jawab: Modul sumber app/api/v1/proyek/proyek-list.dto.ts.
 */

interface ProyekListRow {
  id: string;
  rkKetuaId: string;
  code: string;
  name: string;
  description: string | null;
  status: string;
  startDate: Date | null;
  endDate: Date | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  rkKetua: {
    id: string;
    code: string;
    name: string;
    tim: {
      id: string;
      name: string;
    } | null;
  };
  pics: Array<{
    isPrimary: boolean;
    pegawaiId: string;
    pegawai: {
      id: string;
      namaLengkap: string;
      jabatan: string;
    };
  }>;
  _count: {
    rkAnggota: number;
  };
}

export function toProyekListItemDto(row: ProyekListRow) {
  const primaryPic = row.pics.find((pic) => pic.isPrimary) ?? row.pics[0];

  return {
    id: row.id,
    rkKetuaId: row.rkKetuaId,
    picId: primaryPic?.pegawaiId ?? "",
    code: row.code,
    name: row.name,
    description: row.description,
    status: row.status,
    startDate: row.startDate,
    endDate: row.endDate,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    rkKetua: row.rkKetua,
    pic: primaryPic?.pegawai,
    _count: row._count,
  };
}
