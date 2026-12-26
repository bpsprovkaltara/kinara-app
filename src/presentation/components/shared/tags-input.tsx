"use client";


/**
 * Modul: Komponen: tags-input.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { Badge } from "@/presentation/components/registry-ui/badge";
import { Input } from "@/presentation/components/registry-ui/input";

interface TagsInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

/** Komponen: normalizeTag. */
export function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase();
}

function parseTags(raw: string): string[] {
  return raw
    .split(/[,;\n]+/)
    .map(normalizeTag)
    .filter(Boolean);
}

/** Komponen: TagsInput. */
export function TagsInput({
  value,
  onChange,
  placeholder = "Ketik tag lalu Enter atau koma",
  className,
  disabled = false,
}: TagsInputProps) {
  const [input, setInput] = useState("");

  function addTags(raw: string) {
    const next = [...new Set([...value, ...parseTags(raw)])];
    if (next.length !== value.length) onChange(next);
    setInput("");
  }

  function removeTag(tag: string) {
    onChange(value.filter((t) => t !== tag));
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (input.trim()) addTags(input);
    } else if (e.key === "Backspace" && !input && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className={cn("space-y-2", className)}>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
              className="gap-1 rounded-lg bg-muted text-content-primary hover:bg-muted/70 animate-in fade-in-0 zoom-in-95 duration-150 ease-out"
            >
              {tag}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  className="rounded-sm hover:text-content-primary transition-colors duration-fast ease-out"
                  aria-label={`Hapus tag ${tag}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}
      <Input
        className="rounded-xl border-border"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (input.trim()) addTags(input);
        }}
        placeholder={placeholder}
        disabled={disabled}
      />
      <p className="text-xs text-content-secondary">Pisahkan dengan Enter atau koma. Tag disimpan lowercase.</p>
    </div>
  );
}

/** Komponen: normalizeTags. */
export function normalizeTags(tags: string[]): string[] {
  return [...new Set(tags.map(normalizeTag).filter(Boolean))];
}
