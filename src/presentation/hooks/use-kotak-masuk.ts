/**
 * Modul: Hook: use-kotak-masuk.ts
 * Tanggung jawab: Status koneksi Kotak Masuk, menghubungkan/memutus kotak surat,
 *   daftar surel berhalaman, dan isi satu surel (React Query).
 */

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPost } from "@/shared/lib/api-client";

export interface KotakMasukConnection {
  connected: boolean;
  status: "ACTIVE" | "ERROR" | null;
  username: string | null;
  connectedAt: string | null;
  lastErrorCode: string | null;
}

export interface KotakMasukStatusResponse {
  enabled: boolean;
  allowedDomain: string | null;
  webmailUrl: string | null;
  connection: KotakMasukConnection | null;
}

export interface MailAddressView {
  name: string | null;
  address: string | null;
}

export interface MailSummaryView {
  uid: number;
  from: MailAddressView | null;
  subject: string;
  date: string | null;
  seen: boolean;
  hasAttachments: boolean;
  sizeBytes: number;
}

export interface MailAttachmentView {
  index: number;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}

export interface MailDetailView {
  uid: number;
  from: MailAddressView | null;
  to: MailAddressView[];
  cc: MailAddressView[];
  subject: string;
  date: string | null;
  html: string | null;
  text: string | null;
  attachments: MailAttachmentView[];
}

export interface KotakMasukListParams {
  page: number;
  unread: boolean;
  q: string;
}

export interface KotakMasukListResult {
  items: MailSummaryView[];
  total: number;
  unreadCount: number;
  totalPages: number;
}

export const KOTAK_MASUK_KEY = ["kotak-masuk"] as const;
export const KOTAK_MASUK_STATUS_KEY = [...KOTAK_MASUK_KEY, "status"] as const;
export const KOTAK_MASUK_PAGE_SIZE = 25;

/** Hook React Query: useKotakMasukStatus. */
export function useKotakMasukStatus() {
  return useQuery({
    queryKey: KOTAK_MASUK_STATUS_KEY,
    queryFn: async () => (await apiGet<KotakMasukStatusResponse>("/kotak-masuk")).data,
    staleTime: 60_000,
  });
}

/** Hook React Query: useConnectKotakMasuk. */
export function useConnectKotakMasuk() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { username: string; password: string }) => apiPost<KotakMasukConnection>("/kotak-masuk", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KOTAK_MASUK_KEY }),
  });
}

/** Hook React Query: useDisconnectKotakMasuk. */
export function useDisconnectKotakMasuk() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiDelete<void>("/kotak-masuk"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KOTAK_MASUK_KEY }),
  });
}

/** Hook React Query: useKotakMasukList. */
export function useKotakMasukList(params: KotakMasukListParams, enabled: boolean) {
  return useQuery({
    queryKey: [...KOTAK_MASUK_KEY, "list", params],
    queryFn: async (): Promise<KotakMasukListResult> => {
      const response = await apiGet<MailSummaryView[]>("/kotak-masuk/pesan", {
        page: String(params.page),
        limit: String(KOTAK_MASUK_PAGE_SIZE),
        unread: params.unread ? "1" : undefined,
        q: params.q.trim() || undefined,
      });
      return {
        items: response.data ?? [],
        total: response.total ?? 0,
        unreadCount: response.unreadCount ?? 0,
        totalPages: response.pagination?.totalPages ?? 1,
      };
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    refetchInterval: 5 * 60_000,
  });
}

/** Hook React Query: useKotakMasukMessage. Membuka surel juga menandainya terbaca, jadi daftar ikut disegarkan. */
export function useKotakMasukMessage(uid: number | null) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: [...KOTAK_MASUK_KEY, "pesan", uid],
    queryFn: async () => {
      const response = await apiGet<MailDetailView>(`/kotak-masuk/pesan/${uid}`);
      void queryClient.invalidateQueries({ queryKey: [...KOTAK_MASUK_KEY, "list"] });
      return response.data as MailDetailView;
    },
    enabled: uid !== null,
    staleTime: 5 * 60_000,
  });
}

/** URL unduhan satu lampiran. */
export function kotakMasukAttachmentUrl(uid: number, index: number): string {
  return `/api/v1/kotak-masuk/pesan/${uid}/lampiran/${index}`;
}
