/**
 * Modul: Entity: Bahan
 * Tanggung jawab: Model domain Bahan — logika bisnis dan invariant.
 */

/** Ruang lingkup visibilitas bahan: pribadi atau unit kerja. */
export type BahanScope = 'PERSONAL' | 'UNIT';

export interface BahanProps {
  id: string;
  unitKerjaId: string;
  judul: string;
  deskripsi?: string | null;
  url?: string | null;
  filePath?: string | null;
  mimeType?: string | null;
  sizeBytes?: bigint | null;
  tags: string[];
  scope: BahanScope;
  faviconUrl?: string | null;
  createdById?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  unitKerja?: { id: string; code: string; name: string };
}

export class Bahan {
  private props: BahanProps;

  constructor(props: BahanProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.judul?.trim()) throw new Error('Judul bahan wajib diisi');
  }

  get id() { return this.props.id; }
  get unitKerjaId() { return this.props.unitKerjaId; }
  get judul() { return this.props.judul; }
  get deskripsi() { return this.props.deskripsi ?? undefined; }
  get url() { return this.props.url ?? undefined; }
  get filePath() { return this.props.filePath ?? undefined; }
  get mimeType() { return this.props.mimeType ?? undefined; }
  get sizeBytes() { return this.props.sizeBytes ?? undefined; }
  get tags() { return this.props.tags; }
  /** Ruang lingkup bahan: PERSONAL atau UNIT. */
  get scope() { return this.props.scope; }
  /** URL favicon hasil fetch metadata otomatis. */
  get faviconUrl() { return this.props.faviconUrl ?? undefined; }
  get createdById() { return this.props.createdById ?? undefined; }
  get createdAt() { return this.props.createdAt; }
  get updatedAt() { return this.props.updatedAt; }
  get deletedAt() { return this.props.deletedAt ?? undefined; }
  get unitKerja() { return this.props.unitKerja; }

  toJSON() {
    return {
      ...this.props,
      sizeBytes: this.props.sizeBytes != null ? Number(this.props.sizeBytes) : null,
    };
  }
}
