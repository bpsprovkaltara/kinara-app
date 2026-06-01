/**
 * Modul: Util: pagination.ts
 * Tanggung jawab: Helper bersama lintas layer.
 */

interface PaginationOptions {
  defaultLimit?: number;
  maxLimit?: number;
}

export interface NormalizedPagination {
  page: number;
  limit: number;
}

export interface PaginationMeta extends NormalizedPagination {
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

function toPositiveInteger(value: string | null, fallback: number): number {
  if (!value) return fallback;

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Util: normalizePagination. */
export function normalizePagination(
  searchParams: URLSearchParams,
  options: PaginationOptions = {},
): NormalizedPagination {
  const defaultLimit = options.defaultLimit ?? 20;
  const maxLimit = options.maxLimit ?? 100;
  const page = toPositiveInteger(searchParams.get("page"), 1);
  const requestedLimit = toPositiveInteger(searchParams.get("limit"), defaultLimit);

  return {
    page,
    limit: Math.min(requestedLimit, maxLimit),
  };
}

/** Util: buildPaginationMeta. */
export function buildPaginationMeta({
  page,
  limit,
  total,
}: NormalizedPagination & { total: number }): PaginationMeta {
  const totalPages = Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}
