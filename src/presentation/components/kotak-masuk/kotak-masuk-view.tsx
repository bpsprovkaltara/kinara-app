"use client";

/**
 * Modul: Komponen: kotak-masuk-view.tsx
 * Tanggung jawab: Tata letak Kotak Masuk setelah terhubung: daftar surel di kiri dan
 *   pembaca di kanan (desktop), atau pembaca dalam sheet layar penuh (ponsel).
 */

import { useEffect, useState } from "react";
import { RefreshCw, Unplug } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card } from "@/presentation/components/registry-ui/card";
import { ConfirmDialog } from "@/presentation/components/registry-ui/confirm-action-dialog";
import { Sheet, SheetContent, SheetTitle } from "@/presentation/components/registry-ui/sheet";
import { PageHeader } from "@/presentation/components/shared/page-header";
import { ListPagination } from "@/presentation/components/shared/list-pagination";
import { MailList, type MailFilter } from "@/presentation/components/kotak-masuk/mail-list";
import { MailReader } from "@/presentation/components/kotak-masuk/mail-reader";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import {
  useDisconnectKotakMasuk,
  useKotakMasukList,
  useKotakMasukMessage,
} from "@/presentation/hooks/use-kotak-masuk";

const DESKTOP_QUERY = "(min-width: 1024px)";

function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(true);
  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const update = () => setDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return desktop;
}

interface KotakMasukViewProps {
  username: string;
  webmailUrl: string | null;
}

/** Komponen: KotakMasukView. */
export function KotakMasukView({ username, webmailUrl }: KotakMasukViewProps) {
  const [filter, setFilter] = useState<MailFilter>("semua");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search, 400);
  const isDesktop = useIsDesktop();

  const list = useKotakMasukList({ page, unread: filter === "belum-dibaca", q: debouncedSearch }, true);
  const message = useKotakMasukMessage(selectedUid);
  const disconnect = useDisconnectKotakMasuk();

  useEffect(() => setPage(1), [filter, debouncedSearch]);

  const reader = (
    <MailReader
      mail={message.data}
      isLoading={message.isLoading}
      errorMessage={message.isError ? message.error.message : null}
      webmailUrl={webmailUrl}
    />
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Kotak Masuk" description={`Surel kantor ${username} · hanya baca`}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void list.refetch()}
          disabled={list.isFetching}
          aria-label="Muat ulang surel"
        >
          <RefreshCw className={list.isFetching ? "animate-spin" : undefined} aria-hidden="true" />
          Muat ulang
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setDisconnectOpen(true)}>
          <Unplug aria-hidden="true" />
          Putuskan
        </Button>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[minmax(320px,400px)_1fr]">
        <Card className="overflow-hidden p-0">
          <MailList
            items={list.data?.items ?? []}
            isLoading={list.isLoading}
            isError={list.isError}
            errorMessage={list.error?.message}
            unreadCount={list.data?.unreadCount ?? 0}
            filter={filter}
            onFilterChange={setFilter}
            search={search}
            onSearchChange={setSearch}
            selectedUid={selectedUid}
            onSelect={setSelectedUid}
            footer={
              list.data && list.data.totalPages > 1 ? (
                <div className="px-6 py-3">
                  <ListPagination
                    currentCount={list.data.items.length}
                    itemLabel="surel"
                    page={page}
                    total={list.data.total}
                    totalPages={list.data.totalPages}
                    onPageChange={setPage}
                  />
                </div>
              ) : null
            }
          />
        </Card>

        {isDesktop ? (
          <Card className="hidden min-h-[560px] overflow-hidden p-0 lg:flex lg:flex-col">{reader}</Card>
        ) : (
          <Sheet open={selectedUid !== null} onOpenChange={(open) => !open && setSelectedUid(null)}>
            <SheetContent side="right" className="w-full overflow-y-auto p-0 sm:max-w-full">
              <SheetTitle className="sr-only">Isi surel</SheetTitle>
              {reader}
            </SheetContent>
          </Sheet>
        )}
      </div>

      <ConfirmDialog
        open={disconnectOpen}
        onOpenChange={setDisconnectOpen}
        title="Putuskan kotak surat"
        description="Kata sandi surel yang tersimpan akan dihapus dari Kinara. Surel Anda di server kantor tidak berubah."
        confirmLabel="Putuskan"
        busyLabel="Memutus…"
        variant="destructive"
        showReason={false}
        busy={disconnect.isPending}
        onConfirm={async () => {
          try {
            await disconnect.mutateAsync();
            toast.success("Kotak surat diputus dari Kinara.");
            return true;
          } catch {
            toast.error("Gagal memutus kotak surat. Coba lagi.");
            return false;
          }
        }}
      />
    </div>
  );
}
