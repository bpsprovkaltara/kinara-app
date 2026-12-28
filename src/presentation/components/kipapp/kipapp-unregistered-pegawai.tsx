/**
 * Modul: daftar pegawai KIPAPP yang belum terdaftar di Kinara pada hasil impor.
 * Orang yang sama bisa dilaporkan oleh banyak tim/proyek/RK, jadi ditampilkan sekali saja.
 */

import type { KipappEntryErrorDetail } from '@/presentation/hooks/use-kipapp-integration';

/** Memisahkan pegawai belum terdaftar (unik) dari galat entri lainnya. */
export function splitKipappErrorDetails(details: KipappEntryErrorDetail[]) {
  const isUnregistered = (detail: KipappEntryErrorDetail) => detail.code === 'PEGAWAI_UNRESOLVED';
  return {
    unregistered: [...new Set(details.filter(isUnregistered).map((detail) => detail.message))],
    others: details.filter((detail) => !isUnregistered(detail)),
  };
}

export function KipappUnregisteredPegawai({ messages, limit = messages.length }: { messages: string[]; limit?: number }) {
  if (messages.length === 0) return null;
  return (
    <div className="text-xs text-amber-900 dark:text-amber-200">
      <p className="font-medium">Pegawai belum terdaftar ({messages.length}):</p>
      <ul className="list-disc space-y-0.5 pl-6">
        {messages.slice(0, limit).map((message) => (
          <li key={message}>{message}</li>
        ))}
        {messages.length > limit && <li>+{messages.length - limit} pegawai lainnya</li>}
      </ul>
    </div>
  );
}
