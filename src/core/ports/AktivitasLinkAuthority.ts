/**
 * Modul: Port: AktivitasLinkAuthority
 * Tanggung jawab: Menjawab apakah ketua boleh menempelkan catatan anggota
 *   ke RK pada tim yang ia ketuai. Core tidak mengenal Prisma.
 */

export interface IAktivitasLinkAuthority {
  /**
   * True bila aktor adalah ketua aktif tim tempat RK itu berada, dan pemilik
   * catatan masih anggota tim yang sama. Keanggotaan yang sudah berakhir tidak dihitung.
   */
  ketuaMayLink(
    actorPegawaiId: string,
    ownerPegawaiId: string,
    rkAnggotaId: string,
  ): Promise<boolean>;
}
