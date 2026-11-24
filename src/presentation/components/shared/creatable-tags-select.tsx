"use client";


/**
 * Modul: Komponen: creatable-tags-select.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import * as React from "react";
import { Check, ChevronsUpDown, Plus, X } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { normalizeTag } from "@/presentation/components/shared/tags-input";
import { useBahanTags } from "@/presentation/hooks/use-bahan";
import { useDebouncedValue } from "@/presentation/hooks/use-debounced-value";
import { Button } from "@/presentation/components/registry-ui/button";
import { Badge } from "@/presentation/components/registry-ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/presentation/components/registry-ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/presentation/components/registry-ui/popover";

interface CreatableTagsSelectProps {
  unitKerjaId?: string;
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
  disabled?: boolean;
}

const EMPTY_TAGS: string[] = [];

/** Komponen: CreatableTagsSelect. */
export function CreatableTagsSelect({
  unitKerjaId,
  value,
  onChange,
  placeholder = "Pilih atau buat tag...",
  searchPlaceholder = "Cari tag...",
  className,
  disabled = false,
}: CreatableTagsSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebouncedValue(search, 300);

  const normalizedQuery = normalizeTag(search);
  const { data: tagsRes, isFetching } = useBahanTags(unitKerjaId, debouncedSearch);
  const suggestions = React.useMemo(() => tagsRes?.data ?? EMPTY_TAGS, [tagsRes?.data]);
  const showLoading = isFetching && suggestions.length === 0 && !normalizedQuery;
  const selectedSet = React.useMemo(() => new Set(value), [value]);

  React.useEffect(() => {
    if (open) return;
    setSearch("");
  }, [open]);

  const filteredSuggestions = React.useMemo(
    () => suggestions.filter((tag) => !selectedSet.has(tag)),
    [suggestions, selectedSet],
  );

  const canCreate =
    normalizedQuery.length > 0 &&
    !selectedSet.has(normalizedQuery) &&
    !suggestions.some((tag) => tag === normalizedQuery);

  function addTag(raw: string) {
    const tag = normalizeTag(raw);
    if (!tag || selectedSet.has(tag)) return;
    onChange([...value, tag]);
    setSearch("");
  }

  function removeTag(tag: string) {
    onChange(value.filter((t) => t !== tag));
  }

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && normalizedQuery) {
      e.preventDefault();
      if (selectedSet.has(normalizedQuery)) return;
      const exactMatch = suggestions.includes(normalizedQuery);
      if (exactMatch || canCreate) {
        addTag(normalizedQuery);
      } else if (filteredSuggestions[0]) {
        addTag(filteredSuggestions[0]);
      }
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          role="combobox"
          aria-expanded={open}
          disabled={disabled || !unitKerjaId}
          className={cn(
            "flex h-auto min-h-9 w-full min-w-0 max-w-full items-center justify-between overflow-hidden rounded-xl border border-warm-200 bg-white px-3 py-1.5 text-sm font-normal text-navy-900 shadow-sm hover:border-warm-300 hover:bg-white",
            className,
          )}
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 overflow-hidden">
            {value.length === 0 && (
              <span className="text-navy-400">{placeholder}</span>
            )}
            {value.map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
                className="max-w-full shrink gap-1 rounded-lg bg-warm-100 text-navy-700 hover:bg-warm-200"
              >
                <span className="truncate" title={tag}>
                  {tag}
                </span>
                {!disabled && (
                  <span
                    role="button"
                    tabIndex={0}
                    className="rounded-sm hover:text-navy-900 cursor-pointer"
                    aria-label={`Hapus tag ${tag}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      removeTag(tag);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        removeTag(tag);
                      }
                    }}
                  >
                    <X className="h-3 w-3" />
                  </span>
                )}
              </Badge>
            ))}
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-navy-400" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] rounded-xl border-warm-200 p-0"
        align="center"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={searchPlaceholder}
            value={search}
            onValueChange={setSearch}
            onKeyDown={onInputKeyDown}
          />
          <CommandList>
            {showLoading && (
              <div className="py-3 text-center text-sm text-navy-400">Memuat tag...</div>
            )}
            {canCreate && (
              <CommandGroup heading="Buat baru">
                <CommandItem
                  value={`__create__${normalizedQuery}`}
                  onSelect={() => addTag(normalizedQuery)}
                  className="cursor-pointer gap-2 text-navy-800"
                >
                  <Plus className="h-4 w-4 text-amber-700" />
                  Create &ldquo;{normalizedQuery}&rdquo;
                </CommandItem>
              </CommandGroup>
            )}
            {filteredSuggestions.length > 0 ? (
              <CommandGroup heading="Tag tersedia">
                {filteredSuggestions.map((tag) => (
                  <CommandItem
                    key={tag}
                    value={tag}
                    onSelect={() => addTag(tag)}
                    className="cursor-pointer"
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        selectedSet.has(tag) ? "opacity-100" : "opacity-0",
                      )}
                    />
                    {tag}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : (
              !canCreate &&
              !showLoading && (
                <CommandEmpty>
                  {normalizedQuery
                    ? "Tag tidak ditemukan. Tekan Enter untuk membuat."
                    : "Belum ada tag. Ketik untuk membuat tag baru."}
                </CommandEmpty>
              )
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
