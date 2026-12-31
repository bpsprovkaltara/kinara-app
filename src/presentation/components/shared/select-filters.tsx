import type { ListToolbarProps } from "@/presentation/components/patterns/list-toolbar";
import { Label } from "@/presentation/components/registry-ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";

const ALL = "all";

export interface SelectFilter {
  key: string;
  label: string;
  /** Teks pilihan tanpa filter, mis. "Semua Tim". */
  allLabel: string;
  /** `"all"` berarti tidak difilter. */
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
}

/** Isi popover Filter dan badge filter aktif untuk `ListToolbar`, dari satu daftar. */
export function selectFilters(
  defs: SelectFilter[],
): Required<Pick<ListToolbarProps, "filters" | "activeFilters">> {
  return {
    filters: defs.map((def) => (
      <div key={def.key} className="space-y-1.5">
        <Label htmlFor={`filter-${def.key}`}>{def.label}</Label>
        <Select value={def.value} onValueChange={def.onChange}>
          <SelectTrigger id={`filter-${def.key}`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{def.allLabel}</SelectItem>
            {def.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    )),
    activeFilters: defs
      .filter((def) => def.value !== ALL)
      .map((def) => ({
        key: def.key,
        label: `${def.label}: ${def.options.find((o) => o.value === def.value)?.label ?? def.value}`,
        onRemove: () => def.onChange(ALL),
      })),
  };
}
