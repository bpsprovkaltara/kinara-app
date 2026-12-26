"use client"


/**
 * Modul: UI primitif: collapsible.tsx
 * Tanggung jawab: Komponen dasar shadcn/ui (Radix + Tailwind).
 * Konten membuka/menutup dengan animasi tinggi (`--radix-collapsible-content-height`,
 * tw-animate-css) 200ms; `overflow-hidden` mencegah isi meluber selama animasi.
 */

import * as React from "react"
import * as CollapsiblePrimitive from "@radix-ui/react-collapsible"
import { cn } from "@/shared/utils/cn"

const Collapsible = CollapsiblePrimitive.Root

const CollapsibleTrigger = CollapsiblePrimitive.CollapsibleTrigger

function CollapsibleContent({
  className,
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
  return (
    <CollapsiblePrimitive.CollapsibleContent
      className={cn(
        "overflow-hidden data-[state=open]:animate-collapsible-down data-[state=closed]:animate-collapsible-up duration-200 ease-in-out",
        className,
      )}
      {...props}
    />
  )
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent }
