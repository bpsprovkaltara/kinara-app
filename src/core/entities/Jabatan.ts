/**
 * Modul: Entity: Jabatan
 * Tanggung jawab: Model domain Jabatan — logika bisnis dan invariant.
 */

export interface JabatanProps {
  id: string;
  kipappJabatanId?: string | null;
  nama: string;
  jenisJabatan: string;
  kategori?: string | null;
  rumpun?: string | null;
  jenjang?: string | null;
  kelasJabatan?: number | null;
  eselon?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  pegawaiCount?: number;
}

export class Jabatan {
  private props: JabatanProps;
  constructor(props: JabatanProps) {
    this.props = props;
    if (!props.nama?.trim()) throw new Error('Nama jabatan wajib diisi');
  }
  get id() { return this.props.id; }
  get nama() { return this.props.nama; }
  get jenisJabatan() { return this.props.jenisJabatan; }
  get isActive() { return this.props.isActive; }
  toJSON() {
    return {
      ...this.props,
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
      deletedAt: this.props.deletedAt?.toISOString() ?? null,
    };
  }
}
