"use client";

/**
 * Modul: Kartu masuk SSO-first di halaman `/login`.
 * Tanggung jawab: Membuka login Accounts di tab penuh baru, menerima hasil jabat tangan
 *   antar-tab, menampilkan pesan galat SSO, dan menyediakan tautan akses admin darurat.
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { step } from "@/presentation/components/landing/enter";
import { listenForSso, openSsoTab } from "@/presentation/lib/sso-handshake";
import { SSO_ERROR_MESSAGES } from "@/shared/config/accounts-sso";

const STATUS_TEXT = {
  idle: "",
  waiting: "Selesaikan proses masuk di tab baru. Tekan tombol lagi bila tab itu tertutup.",
  success: "Berhasil masuk. Membuka Kinara…",
};

/** Halaman masuk saat SSO aktif: satu tombol utama yang membuka Accounts di tab penuh baru. */
export function LoginSso({ notice, next }: { notice?: string; next: string | null }) {
  const [error, setError] = useState(notice);
  const [status, setStatus] = useState<keyof typeof STATUS_TEXT>("idle");
  const requestId = useRef<string | null>(null);

  useEffect(
    () =>
      listenForSso({
        isMine: (id) => id === requestId.current,
        success: () => {
          setError(undefined);
          setStatus("success");
          // Navigasi penuh supaya cookie sesi yang baru ikut terbaca.
          window.location.replace(next ?? "/");
        },
        error: (code) => {
          setError(SSO_ERROR_MESSAGES[code]);
          setStatus("idle");
        },
      }),
    [next],
  );

  function handleClick() {
    setError(undefined);
    requestId.current = openSsoTab(next);
    if (requestId.current) setStatus("waiting");
  }

  return (
    <>
      {/* Judul, keterangan, tombol SSO, lalu tautan darurat naik bergiliran (CSS `.enter` di `landing.css`). */}
      <h1 className="enter text-[clamp(2.25rem,3.4vw,3rem)] leading-[1.03]" style={step(0)}>
        Masuk ke Kinara
      </h1>
      <p className="enter mt-4 mb-0 text-base text-steel" style={step(1)}>
        Gunakan akun tunggal pegawai BPS Provinsi Kalimantan Utara.
      </p>

      {error && (
        <div
          className="mt-7 flex items-start gap-2.5 rounded-md border border-destructive/20 bg-feedback-danger-bg px-4 py-3"
          role="alert"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-feedback-danger" />
          <p className="m-0 text-base text-navy">{error}</p>
        </div>
      )}

      <div className="mt-9 flex flex-col">
        <Button
          type="button"
          disabled={status === "success"}
          onClick={handleClick}
          style={step(2)}
          className="enter h-12 w-full rounded-md bg-navy text-base font-semibold text-white hover:bg-steel"
        >
          {status === "success" ? (
            <>
              <Loader2 aria-hidden="true" className="size-5 animate-spin" />
              Masuk dengan SSO BPS Kaltara
            </>
          ) : (
            "Masuk dengan SSO BPS Kaltara"
          )}
        </Button>

        <Link
          href={`/login?${new URLSearchParams({ local: "1", ...(next && { next }) })}`}
          style={step(3)}
          className="enter mt-4 self-center text-sm text-steel underline underline-offset-4 hover:text-navy"
        >
          Akses admin darurat
        </Link>

        <p role="status" aria-live="polite" className="mt-4 mb-0 min-h-6 text-sm leading-relaxed text-steel">
          {STATUS_TEXT[status]}
        </p>
      </div>
    </>
  );
}
