'use client';

/**
 * Modul: Halaman: /integrasi/whatsapp
 * Tanggung jawab: Daftar WhatsApp yang gagal terkirim beserta alasannya, khusus Super Admin.
 */

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { ShieldAlert } from 'lucide-react';
import { isSuperAdmin } from '@/application/policies/role-policy';
import { DataTableCard } from '@/presentation/components/patterns/data-table-card';
import { Button } from '@/presentation/components/registry-ui/button';
import { Skeleton } from '@/presentation/components/registry-ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/presentation/components/registry-ui/table';
import { EmptyState } from '@/presentation/components/shared/empty-state';
import { ListPagination } from '@/presentation/components/shared/list-pagination';
import { useWhatsappFailures } from '@/presentation/hooks/use-whatsapp-failures';
import { WHATSAPP_EVENT_LABELS, whatsappReasonLabel } from '@/shared/constants/whatsapp-message.constants';

const waktu = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export default function IntegrasiWhatsappPage() {
  const { data: session, status } = useSession();
  const [page, setPage] = useState(1);
  const allowed = isSuperAdmin(session);
  const failures = useWhatsappFailures(page, allowed);

  if (status === 'loading' || (allowed && failures.isLoading)) {
    return (
      <div role="status" aria-label="Memuat daftar WhatsApp gagal">
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  if (!allowed) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Akses Terbatas"
        description="Halaman WhatsApp Gagal hanya tersedia untuk Super Admin."
      />
    );
  }

  if (failures.isError || !failures.data?.data) {
    return (
      <div className="flex flex-wrap items-center gap-3 py-4" role="alert">
        <p className="text-sm text-feedback-danger">Gagal memuat daftar WhatsApp yang gagal.</p>
        <Button variant="outline" size="sm" onClick={() => void failures.refetch()}>Coba lagi</Button>
      </div>
    );
  }

  const { data: { configured, items }, pagination } = failures.data;

  return (
    <div className="space-y-4">
      {!configured && (
        <p className="rounded-lg border border-border-default bg-muted px-4 py-3 text-sm text-content-primary" role="note">
          Pengiriman WhatsApp belum dikonfigurasi. Isi NEW_REMINDER_BASE_URL, NEW_REMINDER_API_KEY, dan
          NEW_REMINDER_WEBHOOK_SECRET di environment aplikasi.
        </p>
      )}
      <DataTableCard
        footer={pagination && pagination.total > 0 ? (
          <ListPagination
            currentCount={items.length}
            itemLabel="pesan"
            page={pagination.page}
            total={pagination.total}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
          />
        ) : null}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Waktu</TableHead>
              <TableHead>Penerima</TableHead>
              <TableHead>Pemberitahuan</TableHead>
              <TableHead>Alasan gagal</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-content-secondary">
                  Tidak ada pengiriman yang gagal.
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="whitespace-nowrap text-content-secondary">
                    {waktu.format(new Date(item.createdAt))}
                  </TableCell>
                  <TableCell>{item.pegawaiNama}</TableCell>
                  <TableCell>{WHATSAPP_EVENT_LABELS[item.event] ?? item.event}</TableCell>
                  <TableCell>{whatsappReasonLabel(item.status, item.reason)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
