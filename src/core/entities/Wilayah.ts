/**
 * Modul: Entity: Wilayah
 * Tanggung jawab: Model domain Wilayah — logika bisnis dan invariant.
 */

export interface WilayahProps {
  id: string;
  kipappWilayahId?: string | null;
  kodeBps?: string | null;
  nama: string;
  jenis: string;
  parentId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  parent?: { id: string; kodeBps?: string | null; nama: string } | null;
  childrenCount?: number;
  unitKerjaCount?: number;
}

export class Wilayah {
  private props: WilayahProps;
  constructor(props: WilayahProps) {
    this.props = props;
    if (!props.nama?.trim()) throw new Error('Nama wilayah wajib diisi');
  }
  get id() { return this.props.id; }
  get nama() { return this.props.nama; }
  get jenis() { return this.props.jenis; }
  get kodeBps() { return this.props.kodeBps ?? undefined; }
  get parentId() { return this.props.parentId ?? undefined; }
  get kipappWilayahId() { return this.props.kipappWilayahId ?? undefined; }
  get parent() { return this.props.parent ?? undefined; }
  get childrenCount() { return this.props.childrenCount; }
  get unitKerjaCount() { return this.props.unitKerjaCount; }
  toJSON() {
    return {
      ...this.props,
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
      deletedAt: this.props.deletedAt?.toISOString() ?? null,
    };
  }
}
