/**
 * Modul: kegiatan-list.dto.ts
 * Tanggung jawab: Modul sumber app/api/v1/kegiatan/kegiatan-list.dto.ts.
 */

interface KegiatanListRow {
  id: string;
  proyekId: string;
  code: string;
  name: string;
  description: string | null;
  lokasi: string | null;
  output: string | null;
  metode: string | null;
  catatan: string | null;
  startDate: Date | null;
  endDate: Date | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  proyek: {
    id: string;
    code: string;
    name: string;
  };
  _count: {
    aktivitas: number;
  };
}

export function toKegiatanListItemDto(row: KegiatanListRow) {
  return {
    id: row.id,
    proyekId: row.proyekId,
    code: row.code,
    name: row.name,
    description: row.description,
    lokasi: row.lokasi,
    output: row.output,
    metode: row.metode,
    catatan: row.catatan,
    startDate: row.startDate,
    endDate: row.endDate,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    proyek: row.proyek,
    rkAnggotaCount: row._count.aktivitas,
  };
}
