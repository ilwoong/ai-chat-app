"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function CapabilityButton({
  selected,
  title,
  description,
  meta,
  onClick,
}: {
  selected: boolean;
  title: string;
  description?: string;
  meta?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cn(
        "flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left",
        selected ? "bg-accent text-accent-foreground" : "hover:bg-muted",
      )}
      aria-pressed={selected}
      onClick={onClick}
    >
      <span className="truncate font-mono text-sm font-medium">{title}</span>
      {meta ? <span className="truncate font-mono text-xs text-muted-foreground">{meta}</span> : null}
      {description ? <span className="line-clamp-2 text-xs text-muted-foreground">{description}</span> : null}
    </button>
  );
}

export function InspectorSplit({ list, detail }: { list: ReactNode; detail: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className="max-h-80 overflow-auto border-b p-3 lg:max-h-none lg:w-80 lg:shrink-0 lg:border-r lg:border-b-0">
        {list}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4">{detail}</div>
    </div>
  );
}

export function DetailEmpty({ children }: { children: string }) {
  return (
    <div className="flex min-h-48 items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function EmptyCatalog({ children }: { children: string }) {
  return (
    <p className="rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">{children}</p>
  );
}
