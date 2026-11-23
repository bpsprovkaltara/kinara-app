"use client";

/**
 * Konten tab "Kepegawaian" — jabatan, pangkat, golongan, dan struktur organisasi.
 */

import { Card, CardContent } from "@/presentation/components/registry-ui/card";
import { TabsContent } from "@/presentation/components/registry-ui/tabs";
import { JENIS_JABATAN_LABELS } from "./pegawai-detail.helpers";
import type { PegawaiData } from "@/presentation/hooks/use-pegawai";

interface PegawaiKepegawaianTabProps {
  /** Data pegawai yang ditampilkan pada tab kepegawaian. */
  pegawai: PegawaiData;
}

/**
 * Tab konten "Kepegawaian": jabatan & pangkat (jabatan, jenis jabatan, golongan, eselon)
 * dan struktur organisasi (unit kerja, kode unit, atasan).
 */
export function PegawaiKepegawaianTab({ pegawai }: PegawaiKepegawaianTabProps) {
  return (
    <TabsContent value="kepegawaian">
      <Card className="border-warm-200">
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-navy-700 mb-3">
                Jabatan & Pangkat
              </h3>
              <dl className="space-y-3">
                <div>
                  <dt className="text-xs text-navy-400">Jabatan</dt>
                  <dd className="text-sm font-medium text-navy-900">
                    {pegawai.jabatan}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-navy-400">Jenis Jabatan</dt>
                  <dd className="text-sm text-navy-700">
                    {JENIS_JABATAN_LABELS[pegawai.jenisJabatan] || pegawai.jenisJabatan}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-navy-400">Golongan</dt>
                  <dd className="text-sm font-medium text-navy-900">
                    {pegawai.golongan}
                  </dd>
                </div>
                {pegawai.eselon && (
                  <div>
                    <dt className="text-xs text-navy-400">Eselon</dt>
                    <dd className="text-sm text-navy-700">
                      {pegawai.eselon}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-navy-700 mb-3">
                Struktur Organisasi
              </h3>
              <dl className="space-y-3">
                <div>
                  <dt className="text-xs text-navy-400">Unit Kerja</dt>
                  <dd className="text-sm font-medium text-navy-900">
                    {pegawai.unitKerja?.name || "-"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-navy-400">Kode Unit</dt>
                  <dd className="text-sm font-mono text-navy-700">
                    {pegawai.unitKerja?.code || "-"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-navy-400">Atasan</dt>
                  <dd className="text-sm text-navy-700">
                    {pegawai.atasan
                      ? `${pegawai.atasan.namaLengkap} (${pegawai.atasan.jabatan})`
                      : "Tidak ada"}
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
