/** Port penghapus berkas bukti dukung, di mana pun berkasnya disimpan. */

export interface EvidenceFileLocation {
  storage?: string;
  filePath?: string | null;
  driveFileId?: string | null;
  driveOwnerPegawaiId?: string | null;
}

export interface EvidenceFileRemover {
  /** Menghapus berkas secara permanen; melempar galat bila tidak bisa dipastikan terhapus. */
  remove(file: EvidenceFileLocation): Promise<void>;
}
