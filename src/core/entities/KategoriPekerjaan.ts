/**
 * Modul: Entity: KategoriPekerjaan
 * Tanggung jawab: Model domain Kategori Pekerjaan — logika bisnis dan invariant.
 */

export interface KategoriPekerjaanProps {
  id: string;
  kode: string;
  nama: string;
  deskripsi?: string | null;
  defaultJenisBukti: string;
  wajibFile: boolean;
  wajibLink: boolean;
  minLampiran: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export class KategoriPekerjaan {
  private props: KategoriPekerjaanProps;

  constructor(props: KategoriPekerjaanProps) {
    this.props = props;
    if (!props.kode?.trim()) throw new Error('Kode kategori wajib diisi');
    if (!props.nama?.trim()) throw new Error('Nama kategori wajib diisi');
  }

  get id() { return this.props.id; }
  get kode() { return this.props.kode; }
  get nama() { return this.props.nama; }
  get minLampiran() { return this.props.minLampiran; }

  toJSON() {
    return {
      ...this.props,
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
      deletedAt: this.props.deletedAt?.toISOString() ?? null,
    };
  }
}
