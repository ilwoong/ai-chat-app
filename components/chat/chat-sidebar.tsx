"use client";

import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";

import { StorageAlert } from "@/components/storage-alert";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { ChatRoom } from "@/lib/chat-types";
import { cn } from "@/lib/utils";

type ChatSidebarProps = {
  rooms: ChatRoom[];
  activeId: string;
  hydrated: boolean;
  status?: string | null;
  open: boolean;
  onClose: () => void;
  onCreate: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
};

export function ChatSidebar({
  rooms,
  activeId,
  hydrated,
  status,
  open,
  onClose,
  onCreate,
  onSelect,
  onRename,
  onDelete,
}: ChatSidebarProps) {
  const ordered = [...rooms].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const skipCommit = useRef(false);

  function beginRename(room: ChatRoom) {
    skipCommit.current = false;
    setEditingId(room.id);
    setNameDraft(room.title);
  }

  function finishRename() {
    if (skipCommit.current) {
      skipCommit.current = false;
      setEditingId(null);
      return;
    }
    if (editingId) onRename(editingId, nameDraft);
    setEditingId(null);
  }

  function cancelRename() {
    skipCommit.current = true;
    setEditingId(null);
  }

  return (
    <>
      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-20 bg-black/40 md:hidden"
          aria-label="채팅 목록 닫기"
          onClick={onClose}
        />
      ) : null}
      <aside
        className={cn(
          "z-30 flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground",
          open ? "fixed inset-y-0 left-0 md:static" : "max-md:hidden",
        )}
      >
        <div className="flex flex-col gap-2 px-3 py-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">채팅방</h2>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              aria-label="채팅 목록 닫기"
              onClick={onClose}
            >
              <X />
            </Button>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onCreate} disabled={!hydrated}>
            <Plus />
            새 채팅
          </Button>
        </div>
        <ScrollArea className="min-h-0 flex-1">
          {!hydrated ? (
            status ? (
              <StorageAlert message={status} className="px-3" />
            ) : (
              <p className="px-3 text-sm text-muted-foreground">대화를 불러오는 중...</p>
            )
          ) : (
            <ul className="flex flex-col gap-1 px-2 pb-4" aria-label="채팅방 목록">
              {ordered.map((room) => {
                const active = room.id === activeId;
                const editing = room.id === editingId;
                return (
                  <li key={room.id} className="flex items-center gap-1">
                    {editing ? (
                      <input
                        aria-label="채팅방 이름"
                        value={nameDraft}
                        autoFocus
                        className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                        onChange={(event) => setNameDraft(event.target.value)}
                        onBlur={finishRename}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            finishRename();
                          }
                          if (event.key === "Escape") {
                            event.preventDefault();
                            cancelRename();
                          }
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        className={cn(
                          "min-w-0 flex-1 truncate rounded-lg px-2 py-2 text-left text-sm",
                          active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-muted",
                        )}
                        aria-current={active ? "page" : undefined}
                        title={room.title}
                        onClick={() => onSelect(room.id)}
                      >
                        {room.title}
                      </button>
                    )}
                    {editing ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label="채팅방 이름 저장"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={finishRename}
                      >
                        <Check />
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`${room.title} 이름 변경`}
                        onClick={() => beginRename(room)}
                      >
                        <Pencil />
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`${room.title} 삭제`}
                      onClick={() => onDelete(room.id)}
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
