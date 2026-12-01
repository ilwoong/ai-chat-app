"use client";

import { Download, Plus, Trash2, Upload, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { transportLabel } from "@/lib/inspector-config";
import type { McpServerConfig } from "@/lib/inspector-types";
import { cn } from "@/lib/utils";

type ServerSidebarProps = {
  servers: McpServerConfig[];
  selectedId: string | null;
  connectedIds: string[];
  ready: boolean;
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
  onImport: () => void;
  onExport: () => void;
};

export function ServerSidebar({
  servers,
  selectedId,
  connectedIds,
  ready,
  open,
  onClose,
  onSelect,
  onAdd,
  onDelete,
  onImport,
  onExport,
}: ServerSidebarProps) {
  return (
    <>
      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-20 bg-black/40 md:hidden"
          aria-label="서버 목록 닫기"
          onClick={onClose}
        />
      ) : null}
      <aside
        className={cn(
          "z-30 flex w-72 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground",
          open ? "fixed inset-y-0 left-0 md:static" : "max-md:hidden",
        )}
      >
        <div className="flex flex-col gap-2 border-b border-sidebar-border px-3 py-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">MCP 서버</h2>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              aria-label="서버 목록 닫기"
              onClick={onClose}
            >
              <X />
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onImport} disabled={!ready}>
              <Upload />
              가져오기
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onExport} disabled={!ready}>
              <Download />
              내보내기
            </Button>
          </div>
          <Button type="button" size="sm" onClick={onAdd} disabled={!ready}>
            <Plus />
            서버 추가
          </Button>
        </div>
        <ScrollArea className="min-h-0 flex-1">
          {!ready ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">설정을 불러오는 중...</p>
          ) : servers.length === 0 ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">추가된 서버가 없습니다.</p>
          ) : (
            <ul className="flex flex-col gap-1 px-2 py-2" aria-label="MCP 서버 목록">
              {servers.map((server) => {
                const selected = server.id === selectedId;
                const connected = connectedIds.includes(server.id);
                return (
                  <li key={server.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      className={cn(
                        "min-w-0 flex-1 rounded-lg px-2 py-2 text-left",
                        selected ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-muted",
                      )}
                      aria-current={selected ? "page" : undefined}
                      onClick={() => onSelect(server.id)}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            "size-1.5 shrink-0 rounded-full",
                            connected ? "bg-primary" : "bg-muted-foreground/40",
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm">{server.name.trim() || "이름 없음"}</span>
                      </span>
                      <span className="mt-0.5 block truncate pl-3.5 text-xs text-muted-foreground">
                        {transportLabel(server.transport)} · {connected ? "연결됨" : "끊김"}
                      </span>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`${server.name.trim() || "서버"} 삭제`}
                      onClick={() => onDelete(server.id)}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>
      </aside>
    </>
  );
}
