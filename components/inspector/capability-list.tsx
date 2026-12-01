"use client";

import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CatalogRefresh = {
  note: string | null;
  error: string | null;
  pending: boolean;
  refresh: () => Promise<void>;
};

export function CatalogToolbar({ title, refresh }: { title: string; refresh: CatalogRefresh }) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{title}</h3>
        <Button type="button" variant="outline" size="sm" disabled={refresh.pending} onClick={() => void refresh.refresh()}>
          <RefreshCw className={cn(refresh.pending && "animate-spin")} />
          목록 조회
        </Button>
      </div>
      <RefreshStatus note={refresh.note} error={refresh.error} pending={refresh.pending} />
    </>
  );
}

function RefreshStatus({ note, error, pending }: { note: string | null; error: string | null; pending: boolean }) {
  if (pending) {
    return (
      <p className="text-xs text-muted-foreground" role="status">
        목록을 조회하는 중...
      </p>
    );
  }
  if (error) {
    return (
      <p className="text-xs text-destructive" role="alert">
        {error}
      </p>
    );
  }
  if (!note) return null;
  return <p className="text-xs text-muted-foreground">{note}</p>;
}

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
