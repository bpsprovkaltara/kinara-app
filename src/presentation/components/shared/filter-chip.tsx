"use client";

/**
 * Komponen filter chip bergaya Linear — pill tunggal yang membuka popover
 * pilihan. Ketika kosong tampil dengan border putus-putus; ketika aktif
 * tampil dengan background primary/10 dan tombol hapus inline.
 */

import { useState } from "react";
import { Plus, X, Check } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/presentation/components/registry-ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/presentation/components/registry-ui/command";

/** Opsi tunggal untuk FilterChip. */
export interface FilterChipOption {
  value: string;
  label: string;
}

interface FilterChipProps {
  /** Label yang ditampilkan saat chip kosong maupun sebagai prefix saat aktif. */
  label: string;
  /** Nilai yang dipilih saat ini; undefined berarti belum ada pilihan. */
  value?: string;
  /** Daftar opsi pilihan. */
  options: FilterChipOption[];
  /**
   * Callback saat pilihan berubah.
   * Dipanggil dengan `undefined` saat filter dibersihkan.
   */
  onChange: (value: string | undefined) => void;
  /** Tampilkan input pencarian di dalam popover. */
  searchable?: boolean;
  /** Placeholder untuk input pencarian. */
  searchPlaceholder?: string;
  /** Teks yang ditampilkan saat tidak ada opsi yang cocok. */
  emptyText?: string;
  /** Nonaktifkan chip — tidak bisa diklik. */
  disabled?: boolean;
}

/**
 * FilterChip — pill filter single-select bergaya Linear.
 *
 * Saat kosong: border putus-putus dengan ikon Plus.
 * Saat aktif: background primary/10 dengan label pilihan dan tombol hapus.
 * Popover berisi Command palette; bisa dilengkapi input pencarian.
 */
export function FilterChip({
  label,
  value,
  options,
  onChange,
  searchable = false,
  searchPlaceholder = "Cari...",
  emptyText = "Tidak ada data",
  disabled = false,
}: FilterChipProps) {
  const [open, setOpen] = useState(false);

  const isDisabled = disabled || options.length === 0;
  const selectedLabel = options.find((o) => o.value === value)?.label ?? value;
  const isActive = value !== undefined;

  /**
   * Menangani penghapusan pilihan dari tombol "X" di dalam chip.
   * Harus menghentikan propagasi agar klik tidak membuka popover.
   */
  function handleClear(e: React.MouseEvent | React.KeyboardEvent) {
    e.stopPropagation();
    e.preventDefault();
    onChange(undefined);
    setOpen(false);
  }

  function handleKeyDownClear(e: React.KeyboardEvent) {
    if (e.key === "Enter" || e.key === " ") {
      handleClear(e);
    }
  }

  return (
    <Popover open={open} onOpenChange={isDisabled ? undefined : setOpen}>
      <PopoverTrigger asChild>
        {isActive ? (
          /* --- Chip aktif --- */
          <button
            type="button"
            disabled={isDisabled}
            className={cn(
              "rounded-full h-8 pl-3 pr-1 text-sm inline-flex items-center gap-1.5",
              "border border-primary/30 bg-primary/10 text-content-primary transition-colors duration-fast ease-out",
              // Chip aktif baru dipasang saat filter dipilih: masuk dengan pudar + zoom 95%.
              "animate-in fade-in-0 zoom-in-95 duration-150 ease-out",
              isDisabled && "opacity-50 cursor-not-allowed",
            )}
          >
            <span className="text-content-secondary">{label}:</span>
            <span className="font-semibold max-w-[160px] truncate">
              {selectedLabel}
            </span>
            {/* Tombol hapus — span bukan button agar tidak melanggar aturan DOM nested button */}
            <span
              role="button"
              tabIndex={0}
              aria-label={`Hapus filter ${label}`}
              className="ml-0.5 p-0.5 rounded-full transition-colors duration-fast ease-out hover:bg-primary/15"
              onClick={handleClear}
              onKeyDown={handleKeyDownClear}
            >
              <X className="h-3 w-3" />
            </span>
          </button>
        ) : (
          /* --- Chip kosong --- */
          <button
            type="button"
            disabled={isDisabled}
            className={cn(
              "rounded-full h-8 px-3 text-sm inline-flex items-center gap-1",
              "border border-dashed border-border-strong text-content-secondary bg-card transition-colors duration-fast ease-out",
              "hover:border-primary/50 hover:text-content-primary",
              isDisabled && "opacity-50 cursor-not-allowed",
            )}
          >
            <Plus className="h-3.5 w-3.5" />
            {label}
          </button>
        )}
      </PopoverTrigger>

      <PopoverContent className="p-0 w-[240px]" align="start">
        <Command>
          {searchable && (
            <CommandInput placeholder={searchPlaceholder} />
          )}
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  value={o.value}
                  keywords={[o.label]}
                  onSelect={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === o.value ? "opacity-100" : "opacity-0",
                    )}
                  />
                  {o.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
