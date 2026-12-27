/**
 * Modul: Entity: AktivitasLampiran
 * Tanggung jawab: Model domain Aktivitas Lampiran — logika bisnis dan invariant.
 */

export interface AktivitasLampiranProps {
  id: string;
  aktivitasId: string;
  jenis: string;
  judul: string;
  url?: string | null;
  filePath?: string | null;
  originalFileName?: string | null;
  mimeType?: string | null;
  sizeBytes?: bigint | null;
  status: string;
  catatanRevisi?: string | null;
  verifiedById?: string | null;
  verifiedAt?: Date | null;
  uploadedById?: string | null;
  /** LOCAL, LINK, atau GDRIVE. */
  storage?: string;
  driveFileId?: string | null;
  driveOwnerPegawaiId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export class AktivitasLampiran {
  private props: AktivitasLampiranProps;

  constructor(props: AktivitasLampiranProps) {
    this.props = props;
    if (!props.judul?.trim()) throw new Error('Judul lampiran wajib diisi');
    if (!props.url && !props.filePath) {
      throw new Error('Lampiran harus berupa file atau URL');
    }
  }

  get id() { return this.props.id; }
  get aktivitasId() { return this.props.aktivitasId; }
  get status() { return this.props.status; }
  get jenis() { return this.props.jenis; }
  get uploadedById() { return this.props.uploadedById ?? null; }

  approve(verifiedById: string): AktivitasLampiran {
    return new AktivitasLampiran({
      ...this.props,
      status: 'APPROVED',
      verifiedById,
      verifiedAt: new Date(),
      catatanRevisi: null,
      updatedAt: new Date(),
    });
  }

  reject(verifiedById: string, catatanRevisi: string): AktivitasLampiran {
    if (!catatanRevisi?.trim()) throw new Error('Catatan revisi wajib diisi saat menolak');
    return new AktivitasLampiran({
      ...this.props,
      status: 'REJECTED',
      verifiedById,
      verifiedAt: new Date(),
      catatanRevisi,
      updatedAt: new Date(),
    });
  }

  toJSON() {
    return {
      ...this.props,
      sizeBytes: this.props.sizeBytes != null ? Number(this.props.sizeBytes) : null,
      verifiedAt: this.props.verifiedAt?.toISOString() ?? null,
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
      deletedAt: this.props.deletedAt?.toISOString() ?? null,
    };
  }
}
