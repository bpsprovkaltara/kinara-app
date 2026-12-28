"use client";

/**
 * Modul: Komponen: clamped-text.tsx
 * Tanggung jawab: Teks panjang di sel tabel: membungkus, dibatasi beberapa baris,
 * dan dapat dibuka penuh dengan ketukan atau papan ketik.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

const CLAMP = { 1: "line-clamp-1", 2: "line-clamp-2", 3: "line-clamp-3" } as const;

interface ClampedTextProps {
  children: ReactNode;
  /** Jumlah baris sebelum dipotong. */
  lines?: keyof typeof CLAMP;
  /** Kelas pembungkus, mis. lebar minimum kolom. */
  className?: string;
  textClassName?: string;
  /** Teksnya sendiri menjadi tombol, mis. membuka form edit. */
  onClick?: () => void;
}

/**
 * Tombol "Selengkapnya" hanya muncul bila teks benar-benar terpotong. Tooltip tidak
 * dipakai karena tidak terjangkau di layar sentuh.
 */
export function ClampedText({ children, lines = 3, className, textClassName, onClick }: ClampedTextProps) {
  const textRef = useRef<HTMLSpanElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);

  useEffect(() => {
    const el = textRef.current;
    if (!el || expanded || typeof ResizeObserver === "undefined") return;
    // Dipanggil sekali saat mulai mengamati, lalu tiap lebar kolom berubah.
    const observer = new ResizeObserver(() => setClamped(el.scrollHeight > el.clientHeight + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [children, expanded, lines]);

  // Pemotongan ada di span, bukan di tombol: isi <button> tidak ikut line-clamp.
  const text = (
    <span
      ref={textRef}
      className={cn("[overflow-wrap:anywhere]", expanded ? "block" : CLAMP[lines], textClassName)}
    >
      {children}
    </span>
  );

  return (
    <div className={cn("whitespace-normal", className)}>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="block w-full rounded text-left transition-colors hover:text-content-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {text}
        </button>
      ) : (
        text
      )}
      {(clamped || expanded) && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
          className="min-h-6 rounded text-xs font-medium text-content-secondary underline underline-offset-2 hover:text-content-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {expanded ? "Ringkas" : "Selengkapnya"}
        </button>
      )}
    </div>
  );
}
