"use client";

/**
 * Modul: Komponen: kegiatan-rk-anggota-list.tsx
 * Tanggung jawab: Daftar baca-saja RK Anggota yang dipakai aktivitas sebuah kegiatan.
 * Kegiatan tidak menyimpan RK sendiri; hubungannya diturunkan dari aktivitas.
 */

import { useKegiatanRKAnggotaList } from "@/presentation/hooks/use-kegiatan";

/** Komponen: KegiatanRkAnggotaList. */
export function KegiatanRkAnggotaList({ kegiatanId }: { kegiatanId: string }) {
  // staleTime 0: aktivitas bisa baru ditambahkan di halaman lain.
  const { data, isLoading, isError } = useKegiatanRKAnggotaList(kegiatanId, { staleTime: 0 });
  const dipakai = (data?.data ?? []).filter((row) => row.aktivitasCount > 0);

  return (
    <section className="space-y-2 border-t border-border pt-4" aria-labelledby="kegiatan-rk-label">
      <div>
        <h3 id="kegiatan-rk-label" className="text-sm font-semibold text-content-primary">RK Anggota</h3>
        <p className="text-xs text-content-secondary">Terisi otomatis dari aktivitas di kegiatan ini.</p>
      </div>
      {isLoading ? (
        <p className="text-sm text-content-secondary">Memuat RK Anggota...</p>
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">RK Anggota gagal dimuat.</p>
      ) : dipakai.length === 0 ? (
        <p className="text-sm text-content-secondary">
          Belum ada. RK Anggota muncul setelah aktivitasnya ditambahkan ke kegiatan ini.
        </p>
      ) : (
        <ul className="list-none divide-y divide-border rounded-lg border border-border ps-0 *:mt-0">
          {dipakai.map((row) => (
            <li key={row.rkAnggotaId} className="flex flex-col gap-x-3 px-3 py-2 text-sm sm:flex-row sm:justify-between">
              <span className="min-w-0 text-content-primary [overflow-wrap:anywhere]">
                {row.rkAnggota.code} — {row.rkAnggota.name}
              </span>
              <span className="shrink-0 text-content-secondary">{row.aktivitasCount} aktivitas</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
