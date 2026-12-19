"use client";

/**
 * Konten tab "Informasi" — data pribadi dan unit organisasi pegawai.
 */

import { SectionCard } from "@/presentation/components/patterns/section-card";
import { TabsContent } from "@/presentation/components/registry-ui/tabs";
import { StatusBadge, formatDate, calculateMasaKerja } from "./pegawai-detail.helpers";
import type { PegawaiData } from "@/presentation/hooks/use-pegawai";

interface PegawaiInfoTabProps {
  /** Data pegawai yang ditampilkan pada tab informasi. */
  pegawai: PegawaiData;
}

/**
 * Tab konten "Informasi": data pribadi (NIP, nama, email, HP, status)
 * dan unit organisasi (unit kerja, tanggal masuk, masa kerja, timestamp).
 */
export function PegawaiInfoTab({ pegawai }: PegawaiInfoTabProps) {
  return (
    <TabsContent value="info">
      <SectionCard contentClassName="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-content-primary mb-3">
                Data Pribadi
              </h3>
              <dl className="space-y-3">
                <div>
                  <dt className="text-xs text-content-secondary">NIP</dt>
                  <dd className="text-sm font-mono font-medium text-content-primary">
                    {pegawai.nip}
                  </dd>
                </div>
                {pegawai.nipBps && (
                  <div>
                    <dt className="text-xs text-content-secondary">NIP BPS</dt>
                    <dd className="text-sm font-mono font-medium text-content-primary">
                      {pegawai.nipBps}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-content-secondary">Nama Lengkap</dt>
                  <dd className="text-sm font-medium text-content-primary">
                    {pegawai.namaLengkap}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-content-secondary">Email</dt>
                  <dd className="text-sm text-content-primary">
                    {pegawai.user?.email || "-"}
                  </dd>
                </div>
                {pegawai.nomorHp && (
                  <div>
                    <dt className="text-xs text-content-secondary">Nomor HP</dt>
                    <dd className="text-sm text-content-primary">
                      {pegawai.nomorHp}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-content-secondary">Status</dt>
                  <dd>
                    <StatusBadge status={pegawai.status} />
                  </dd>
                </div>
              </dl>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-content-primary mb-3">
                Unit Organisasi
              </h3>
              <dl className="space-y-3">
                <div>
                  <dt className="text-xs text-content-secondary">Unit Kerja</dt>
                  <dd className="text-sm font-medium text-content-primary">
                    {pegawai.unitKerja?.code} - {pegawai.unitKerja?.name || "-"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-content-secondary">Tanggal Masuk</dt>
                  <dd className="text-sm text-content-primary">
                    {formatDate(pegawai.tanggalMasuk)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-content-secondary">Masa Kerja</dt>
                  <dd className="text-sm text-content-primary">
                    {calculateMasaKerja(pegawai.tanggalMasuk)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-content-secondary">Dibuat</dt>
                  <dd className="text-sm text-content-primary">
                    {formatDate(pegawai.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-content-secondary">Diperbarui</dt>
                  <dd className="text-sm text-content-primary">
                    {formatDate(pegawai.updatedAt)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
      </SectionCard>
    </TabsContent>
  );
}
