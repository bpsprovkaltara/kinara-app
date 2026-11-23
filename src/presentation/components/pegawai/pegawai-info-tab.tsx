"use client";

/**
 * Konten tab "Informasi" — data pribadi dan unit organisasi pegawai.
 */

import { Card, CardContent } from "@/presentation/components/registry-ui/card";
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
      <Card className="border-warm-200">
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-navy-700 mb-3">
                Data Pribadi
              </h3>
              <dl className="space-y-3">
                <div>
                  <dt className="text-xs text-navy-400">NIP</dt>
                  <dd className="text-sm font-mono font-medium text-navy-900">
                    {pegawai.nip}
                  </dd>
                </div>
                {pegawai.nipBps && (
                  <div>
                    <dt className="text-xs text-navy-400">NIP BPS</dt>
                    <dd className="text-sm font-mono font-medium text-navy-900">
                      {pegawai.nipBps}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-navy-400">Nama Lengkap</dt>
                  <dd className="text-sm font-medium text-navy-900">
                    {pegawai.namaLengkap}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-navy-400">Email</dt>
                  <dd className="text-sm text-navy-700">
                    {pegawai.user?.email || "-"}
                  </dd>
                </div>
                {pegawai.nomorHp && (
                  <div>
                    <dt className="text-xs text-navy-400">Nomor HP</dt>
                    <dd className="text-sm text-navy-700">
                      {pegawai.nomorHp}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-navy-400">Status</dt>
                  <dd>
                    <StatusBadge status={pegawai.status} />
                  </dd>
                </div>
              </dl>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-navy-700 mb-3">
                Unit Organisasi
              </h3>
              <dl className="space-y-3">
                <div>
                  <dt className="text-xs text-navy-400">Unit Kerja</dt>
                  <dd className="text-sm font-medium text-navy-900">
                    {pegawai.unitKerja?.code} - {pegawai.unitKerja?.name || "-"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-navy-400">Tanggal Masuk</dt>
                  <dd className="text-sm text-navy-700">
                    {formatDate(pegawai.tanggalMasuk)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-navy-400">Masa Kerja</dt>
                  <dd className="text-sm text-navy-700">
                    {calculateMasaKerja(pegawai.tanggalMasuk)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-navy-400">Dibuat</dt>
                  <dd className="text-sm text-navy-700">
                    {formatDate(pegawai.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-navy-400">Diperbarui</dt>
                  <dd className="text-sm text-navy-700">
                    {formatDate(pegawai.updatedAt)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
