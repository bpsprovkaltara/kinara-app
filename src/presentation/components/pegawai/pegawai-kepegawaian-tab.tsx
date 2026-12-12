"use client";

/**
 * Konten tab "Kepegawaian" — jabatan, pangkat, golongan, dan struktur organisasi.
 */

import { SectionCard } from "@/presentation/components/patterns/section-card";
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
      <SectionCard contentClassName="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-content-primary mb-3">
                Jabatan & Pangkat
              </h3>
              <dl className="space-y-3">
                <div>
                  <dt className="text-xs text-content-secondary">Jabatan</dt>
                  <dd className="text-sm font-medium text-content-primary">
                    {pegawai.jabatan}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-content-secondary">Jenis Jabatan</dt>
                  <dd className="text-sm text-content-primary">
                    {JENIS_JABATAN_LABELS[pegawai.jenisJabatan] || pegawai.jenisJabatan}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-content-secondary">Golongan</dt>
                  <dd className="text-sm font-medium text-content-primary">
                    {pegawai.golongan}
                  </dd>
                </div>
                {pegawai.eselon && (
                  <div>
                    <dt className="text-xs text-content-secondary">Eselon</dt>
                    <dd className="text-sm text-content-primary">
                      {pegawai.eselon}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-content-primary mb-3">
                Struktur Organisasi
              </h3>
              <dl className="space-y-3">
                <div>
                  <dt className="text-xs text-content-secondary">Unit Kerja</dt>
                  <dd className="text-sm font-medium text-content-primary">
                    {pegawai.unitKerja?.name || "-"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-content-secondary">Kode Unit</dt>
                  <dd className="text-sm font-mono text-content-primary">
                    {pegawai.unitKerja?.code || "-"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-content-secondary">Atasan</dt>
                  <dd className="text-sm text-content-primary">
                    {pegawai.atasan
                      ? `${pegawai.atasan.namaLengkap} (${pegawai.atasan.jabatan})`
                      : "Tidak ada"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
      </SectionCard>
    </TabsContent>
  );
}
