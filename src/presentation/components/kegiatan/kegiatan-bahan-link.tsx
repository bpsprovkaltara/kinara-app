"use client";

/**
 * Modul: Komponen: kegiatan-bahan-link.tsx
 * Tanggung jawab: Tautan ke halaman Bahan satu kegiatan, dipakai di daftar /kegiatan
 *   dan tab Kegiatan di detail proyek.
 */

import Link from "next/link";
import { Paperclip } from "lucide-react";

interface KegiatanBahanLinkProps {
  kegiatan: { id: string; name: string };
  /** Kueri halaman Bahan, termasuk `?`: dari mana halaman itu dibuka. */
  query: string;
  /** Alamat halaman ini dengan posisi sekarang, untuk tombol Kembali peramban. */
  returnTo: string;
}

/** Komponen: KegiatanBahanLink. */
export function KegiatanBahanLink({ kegiatan, query, returnTo }: KegiatanBahanLinkProps) {
  return (
    <Link
      href={`/kegiatan/${kegiatan.id}/bahan${query}`}
      aria-label={`Bahan kegiatan ${kegiatan.name}`}
      // Filter dan tab hanya ada di state; simpan di riwayat sebelum halaman ditinggalkan.
      onClick={() => window.history.replaceState(null, "", returnTo)}
      className="mt-0.5 inline-flex min-h-6 items-center gap-1 rounded-sm text-xs font-medium text-content-accent underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
      Bahan
    </Link>
  );
}
