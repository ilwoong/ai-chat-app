"use client";

import { Cable, PanelLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { Composer } from "@/components/chat/composer";
import { MessageList } from "@/components/chat/message-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { readChatStream } from "@/lib/chat-stream";
import {
  createChatRoom,
  deleteChatRoom,
  renameChatRoom,
  selectChatRoom,
  updateRoomMessages,
  useChatStore,
  useIsClient,
} from "@/lib/chat-storage";
import type { ChatMessage } from "@/lib/chat-types";
import { cn } from "@/lib/utils";

const EMPTY_MESSAGES: ChatMessage[] = [];

type ChatScreenProps = {
  model: string;
};

function createMessage(role: ChatMessage["role"], content: string): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    createdAt: new Date().toISOString(),
  };
}

async function readError(response: Response) {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
  return typeof body?.error === "string" ? body.error : "요청에 실패했습니다.";
}

export function ChatScreen({ model }: ChatScreenProps) {
  const store = useChatStore();
  const hydrated = useIsClient();
  const active = store.rooms.find((room) => room.id === store.activeId);
  const messages = active ? active.messages : EMPTY_MESSAGES;
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const requestId = useRef(0);
  const streamingRoomRef = useRef<string | null>(null);
  const assistantIdRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const lastMessage = messages.at(-1);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, lastMessage?.id, lastMessage?.content, streaming, error, store.activeId]);

  function stopStream() {
    const roomId = streamingRoomRef.current;
    const assistantId = assistantIdRef.current;
    requestId.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    streamingRoomRef.current = null;
    assistantIdRef.current = null;
    if (roomId && assistantId) {
      updateRoomMessages(roomId, (current) =>
        current.filter((message) => message.id !== assistantId || message.content.trim()),
      );
    }
    setError(null);
    setStreaming(false);
  }

  async function streamReply(roomId: string, history: ChatMessage[]) {
    const id = requestId.current + 1;
    requestId.current = id;
    const assistantId = crypto.randomUUID();
    streamingRoomRef.current = roomId;
    assistantIdRef.current = assistantId;
    setError(null);
    setStreaming(true);
    updateRoomMessages(roomId, [...history, { ...createMessage("assistant", ""), id: assistantId }]);

    const controller = new AbortController();
    abortRef.current = controller;
    let received = "";

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.map(({ role, content }) => ({ role, content })),
        }),
        signal: controller.signal,
      });

      if (!response.ok) throw new Error(await readError(response));

      await readChatStream(response, {
        onText(text) {
          received += text;
          const snapshot = received;
          updateRoomMessages(roomId, (current) =>
            current.map((message) =>
              message.id === assistantId ? { ...message, content: snapshot } : message,
            ),
          );
        },
        onError(message) {
          throw new Error(message);
        },
      });

      if (requestId.current !== id) return;
      if (!received.trim()) {
        updateRoomMessages(roomId, (current) => current.filter((message) => message.id !== assistantId));
        setError("응답이 비어 있습니다. 다시 시도해 주세요.");
      }
    } catch (caught) {
      if (requestId.current !== id) return;
      updateRoomMessages(roomId, (current) =>
        current.filter((message) => message.id !== assistantId || message.content.trim()),
      );
      if (!controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : "응답을 가져오지 못했습니다.");
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      if (requestId.current === id) {
        streamingRoomRef.current = null;
        assistantIdRef.current = null;
        setStreaming(false);
      }
    }
  }

  function handleSubmit() {
    const content = draft.trim();
    if (!content || streaming || !active) return;
    const history = [...messages, createMessage("user", content)];
    setDraft("");
    void streamReply(active.id, history);
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  function handleRetry() {
    if (streaming || !active) return;
    const history = messages.at(-1)?.role === "assistant" ? messages.slice(0, -1) : messages;
    if (history.at(-1)?.role !== "user") return;
    void streamReply(active.id, history);
  }

  function handleCreate() {
    stopStream();
    setDraft("");
    createChatRoom();
    setSidebarOpen(false);
  }

  function handleSelect(id: string) {
    if (id !== store.activeId) {
      stopStream();
      setDraft("");
      selectChatRoom(id);
    }
    setSidebarOpen(false);
  }

  function handleRename(id: string, title: string) {
    renameChatRoom(id, title);
  }

  function handleDelete(id: string) {
    if (id === store.activeId || id === streamingRoomRef.current) stopStream();
    if (id === store.activeId) setDraft("");
    deleteChatRoom(id);
  }

  return (
    <div className="relative flex h-dvh overflow-hidden bg-background text-foreground">
      <ChatSidebar
        rooms={store.rooms}
        activeId={store.activeId}
        hydrated={hydrated}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onCreate={handleCreate}
        onSelect={handleSelect}
        onRename={handleRename}
        onDelete={handleDelete}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b px-4 py-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="채팅 목록"
            onClick={() => setSidebarOpen(true)}
          >
            <PanelLeft />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold">{active?.title ?? "채팅"}</h1>
            <p className="truncate text-xs text-muted-foreground">{model}</p>
          </div>
          <Link
            href="/inspector"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "ml-auto")}
            aria-label="MCP 인스펙터"
          >
            <Cable />
            <span className="max-sm:sr-only">인스펙터</span>
          </Link>
        </header>

        <MessageList messages={messages} hydrated={hydrated} streaming={streaming} bottomRef={bottomRef} />

        {error ? (
          <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 pb-2">
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={handleRetry}>
              다시 시도
            </Button>
          </div>
        ) : null}

        <Composer
          value={draft}
          streaming={streaming}
          onChange={setDraft}
          onSubmit={handleSubmit}
          onStop={handleStop}
        />
        <p className="mx-auto w-full max-w-3xl px-4 pb-4 text-xs text-muted-foreground">
          대화는 이 브라우저의 localStorage에만 저장됩니다. 공용 PC에서는 민감한 내용을 남기지 마세요. / 는
          프롬프트 힌트입니다.
        </p>
      </div>
    </div>
  );
}
