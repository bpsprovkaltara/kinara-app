/**
 * Modul: Komponen: mobile-aktivitas-section.tsx
 * Tanggung jawab: Satu bagian daftar aktivitas di aplikasi mobile — judul,
 * keadaan memuat, galat, kosong, lalu kartu-kartu aktivitas.
 */

import { Loader2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  MobileAktivitasCard,
  type MobileAktivitasItem,
} from "./mobile-aktivitas-card";
import { useSimpanIsianKirim } from "@/presentation/hooks/use-kipapp-kirim";
import { cn } from "@/shared/utils/cn";
import { FADE_IN_DOWN, staggerStyle } from "@/presentation/components/shared/motion";

interface MobileAktivitasSectionProps {
  title: string;
  items: MobileAktivitasItem[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  emptyText: string;
  /** `null` sebelum hidrasi: label tenggat disembunyikan dulu. */
  today: Date | null;
  onOpenBukti: (item: MobileAktivitasItem) => void;
  /** Auditor atau sesi yang belum siap: tanda siap kirim disembunyikan. */
  readOnly: boolean;
  action?: React.ReactNode;
}

export function MobileAktivitasSection({
  title,
  items,
  isLoading,
  isError,
  onRetry,
  emptyText,
  today,
  onOpenBukti,
  readOnly,
  action,
}: MobileAktivitasSectionProps) {
  const simpanIsian = useSimpanIsianKirim();
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-content-primary">{title}</h2>
        {action}
      </div>
      {isLoading ? (
        <div role="status" className="flex items-center gap-2 py-4 text-sm text-content-secondary">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Memuat…
        </div>
      ) : isError ? (
        <div role="alert" className="flex items-center justify-between gap-2 py-2 text-sm text-content-secondary">
          <span>Gagal memuat. Periksa koneksi Anda.</span>
          <Button size="sm" variant="outline" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      ) : !items || items.length === 0 ? (
        <p className="py-2 text-sm text-content-secondary">{emptyText}</p>
      ) : (
        <ul className="flex list-none flex-col gap-2 ps-0 *:mt-0">
          {items.map((item, index) => (
            // Kartu memudar + turun 4px bertahap (40ms per item, maksimal 6 item).
            <li key={item.id} className={cn(FADE_IN_DOWN, "fill-mode-backwards")} style={staggerStyle(index)}>
              <MobileAktivitasCard
                item={item}
                today={today}
                onOpenBukti={onOpenBukti}
                onSiapKirim={
                  readOnly
                    ? undefined
                    : (siapKirim) => simpanIsian.mutate({ aktivitasId: item.id, isian: { siapKirim } })
                }
                isSiapKirimPending={simpanIsian.isPending}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
