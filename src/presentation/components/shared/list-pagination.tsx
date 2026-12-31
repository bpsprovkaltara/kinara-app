"use client";


/**
 * Modul: Komponen: list-pagination.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { Button } from "@/presentation/components/registry-ui/button";

/** Tanpa jarak luar: taruh di `footer` DataTableCard. */
interface ListPaginationProps {
  currentCount: number;
  itemLabel: string;
  page: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

function getVisiblePages(page: number, totalPages: number) {
  const pageCount = Math.min(totalPages, 5);
  const start = Math.max(1, Math.min(page - 2, totalPages - pageCount + 1));

  return Array.from({ length: pageCount }, (_, index) => start + index);
}

/** Komponen: ListPagination. */
export function ListPagination({
  currentCount,
  itemLabel,
  page,
  total,
  totalPages,
  onPageChange,
}: ListPaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const visiblePages = getVisiblePages(page, safeTotalPages);

  return (
    <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-content-secondary">
        Menampilkan {currentCount} dari {total} {itemLabel}
      </p>
      {safeTotalPages > 1 && (
        <nav aria-label={`Paginasi ${itemLabel}`} className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            className="text-xs"
          >
            Sebelumnya
          </Button>
          {visiblePages.map((visiblePage) => (
            <Button
              key={visiblePage}
              variant={visiblePage === page ? "default" : "ghost"}
              size="sm"
              className="h-8 w-8 p-0 text-xs"
              aria-current={visiblePage === page ? "page" : undefined}
              onClick={() => onPageChange(visiblePage)}
            >
              {visiblePage}
            </Button>
          ))}
          <Button
            variant="ghost"
            size="sm"
            disabled={page >= safeTotalPages}
            onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
            className="text-xs"
          >
            Selanjutnya
          </Button>
        </nav>
      )}
    </div>
  );
}
