/**
 * Modul: pegawai-list.dto.ts
 * Tanggung jawab: Modul sumber app/api/v1/pegawai/pegawai-list.dto.ts.
 */

interface PegawaiListRow {
  id: string;
  userId: string;
  unitKerjaId: string;
  role: string;
  nip: string;
  nipBps: string | null;
  namaLengkap: string;
  email: string;
  nomorHp: string | null;
  jabatan: string;
  jenisJabatan: string;
  golongan: string;
  eselon: string | null;
  atasanId: string | null;
  tanggalMasuk: Date;
  status: string;
  foto: string | null;
  createdAt: Date;
  updatedAt: Date;
  unitKerja: {
    id: string;
    name: string;
    code: string;
  };
  user: {
    id: string;
    email: string;
    name: string | null;
    isActive: boolean;
  };
  atasan: {
    id: string;
    namaLengkap: string;
    jabatan: string;
  } | null;
}

export function toPegawaiListItemDto(row: PegawaiListRow) {
  return {
    id: row.id,
    userId: row.userId,
    unitKerjaId: row.unitKerjaId,
    role: row.role,
    nip: row.nip,
    nipBps: row.nipBps ?? undefined,
    namaLengkap: row.namaLengkap,
    email: row.email,
    nomorHp: row.nomorHp ?? undefined,
    jabatan: row.jabatan,
    jenisJabatan: row.jenisJabatan,
    golongan: row.golongan,
    eselon: row.eselon ?? undefined,
    atasanId: row.atasanId ?? undefined,
    tanggalMasuk: row.tanggalMasuk,
    status: row.status,
    foto: row.foto ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    unitKerja: row.unitKerja,
    user: row.user,
    atasan: row.atasan ?? undefined,
  };
}
