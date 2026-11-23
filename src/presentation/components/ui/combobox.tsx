"use client";


/**
 * Modul: UI primitif: combobox.tsx
 * Tanggung jawab: Komponen dasar shadcn/ui (Radix + Tailwind).
 */

import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { cn } from "@/shared/utils/cn";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/presentation/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/presentation/components/registry-ui/popover";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
}

interface ComboboxProps {
  options: ComboboxOption[];
  value?: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
}

/** Komponen: Combobox. */
export function Combobox({
  options,
  value,
  onValueChange,
  placeholder = "Pilih opsi...",
  searchPlaceholder = "Cari...",
  emptyText = "Tidak ada hasil.",
  className,
  disabled = false,
  leftIcon,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false);

  const selectedOption = React.useMemo(
    () => options.find((option) => option.value === value),
    [options, value]
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "flex h-9 w-full items-center justify-between whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm ring-offset-background placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1 text-slate-950 font-medium hover:bg-white hover:border-slate-400 transition-colors",
            className
          )}
        >
          <div className="flex items-center gap-2 truncate">
            {leftIcon}
            <span className="truncate">
              {selectedOption ? selectedOption.label : placeholder}
            </span>
          </div>
          <ChevronsUpDown className="h-4 w-4 opacity-100 text-slate-900" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] max-w-[400px] p-0 z-[100] pointer-events-auto shadow-xl border border-slate-300 rounded-lg overflow-hidden" align="center">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value} 
                  keywords={[option.label, option.description || ""]}
                  onSelect={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                  className="flex flex-col items-start cursor-pointer pointer-events-auto opacity-100 aria-selected:opacity-100 data-[disabled]:opacity-50 py-3 px-4"
                >
                  <div className="flex items-center w-full mb-1">
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4 shrink-0 text-black stroke-[3px]",
                        value === option.value ? "opacity-100" : "opacity-0"
                      )}
                    />
                    <span className="font-medium text-black text-base">{option.label}</span>
                  </div>
                  {option.description && (
                    <span className="ml-6 text-xs text-slate-700 font-normal">
                      {option.description}
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
