"use client";

import { Cable, PanelLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { AccountMenu } from "@/components/auth/account-menu";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { Composer } from "@/components/chat/composer";
import { MessageList } from "@/components/chat/message-list";
import { StorageAlert } from "@/components/storage-alert";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { readChatStream } from "@/lib/chat-stream";
import {
  createChatRoom,
  deleteChatRoom,
  flushChatStore,
  renameChatRoom,
  selectChatRoom,
  updateRoomMessages,
  useChatReady,
  useChatStorageError,
  useChatStore,
} from "@/lib/chat-storage";
import type { ChatMessage, ChatToolCall } from "@/lib/chat-types";
import { authorizedInit } from "@/lib/supabase/session";

const EMPTY_MESSAGES: ChatMessage[] = [];

type ChatScreenProps = {
  model: string;
};

function keepAssistant(message: ChatMessage, assistantId: string) {
  if (message.id !== assistantId) return true;
  return Boolean(message.content.trim() || message.toolCalls?.length);
}

function applyToolResult(
  calls: ChatToolCall[] | undefined,
  result: Pick<ChatToolCall, "id" | "state" | "output" | "images">,
) {
  return (calls ?? []).map((call) =>
    call.id === result.id
      ? {
          ...call,
          state: result.state,
          ...(result.output !== undefined ? { output: result.output } : {}),
          ...(result.images?.length ? { images: result.images } : {}),
        }
      : call,
  );
}

async function loadMcpSummary(signal: AbortSignal) {
  try {
    const response = await fetch("/api/mcp/sessions", await authorizedInit({ method: "GET", signal }));
    if (!response.ok) return "연결된 MCP 서버 없음";
    const body = (await response.json()) as { servers?: { name?: unknown; toolCount?: unknown }[] };
    const servers = Array.isArray(body.servers) ? body.servers : [];
    const tools = servers.reduce((sum, server) => sum + (typeof server.toolCount === "number" ? server.toolCount : 0), 0);
    if (tools === 0) return "연결된 MCP 서버 없음";
    const names = servers
      .map((server) => (typeof server.name === "string" ? server.name : ""))
      .filter(Boolean)
      .join(", ");
    return names ? `${names} · 도구 ${tools}개` : `MCP 도구 ${tools}개`;
  } catch {
    return "연결된 MCP 서버 없음";
  }
}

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
  const hydrated = useChatReady();
  const storageError = useChatStorageError();
  const active = store.rooms.find((room) => room.id === store.activeId);
  const messages = active ? active.messages : EMPTY_MESSAGES;
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mcpSummary, setMcpSummary] = useState("MCP 연결을 확인하는 중...");
  const abortRef = useRef<AbortController | null>(null);
  const requestId = useRef(0);
  const streamingRoomRef = useRef<string | null>(null);
  const assistantIdRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const lastMessage = messages.at(-1);
  const toolMarker = lastMessage?.toolCalls
    ?.map((call) => `${call.state}:${call.images?.length ?? 0}:${call.output?.length ?? 0}`)
    .join("|");
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, lastMessage?.id, lastMessage?.content, toolMarker, streaming, error, store.activeId]);

  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => {
      void loadMcpSummary(controller.signal).then((summary) => {
        if (!controller.signal.aborted) setMcpSummary(summary);
      });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      window.removeEventListener("focus", refresh);
    };
  }, [store.activeId]);

  function stopStream() {
    const roomId = streamingRoomRef.current;
    const assistantId = assistantIdRef.current;
    requestId.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    streamingRoomRef.current = null;
    assistantIdRef.current = null;
    if (roomId && assistantId) {
      updateRoomMessages(roomId, (current) => current.filter((message) => keepAssistant(message, assistantId)));
    }
    flushChatStore();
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
      const response = await fetch(
        "/api/chat",
        await authorizedInit({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: history.map(({ role, content }) => ({ role, content })),
          }),
          signal: controller.signal,
        }),
      );

      if (!response.ok) throw new Error(await readError(response));

      await readChatStream(response, {
        onText(text) {
          received += text;
          const snapshot = received;
          updateRoomMessages(roomId, (current) =>
            current.map((message) => (message.id === assistantId ? { ...message, content: snapshot } : message)),
          );
        },
        onTool(tool) {
          updateRoomMessages(roomId, (current) =>
            current.map((message) =>
              message.id === assistantId ? { ...message, toolCalls: [...(message.toolCalls ?? []), tool] } : message,
            ),
          );
        },
        onToolResult(result) {
          updateRoomMessages(roomId, (current) =>
            current.map((message) =>
              message.id === assistantId ? { ...message, toolCalls: applyToolResult(message.toolCalls, result) } : message,
            ),
          );
        },
        onError(message) {
          throw new Error(message);
        },
      });

      if (requestId.current !== id) return;
      if (!received.trim()) {
        let kept = false;
        updateRoomMessages(roomId, (current) => {
          const next = current.filter((message) => keepAssistant(message, assistantId));
          kept = next.some((message) => message.id === assistantId);
          return next;
        });
        if (!kept) setError("응답이 비어 있습니다. 다시 시도해 주세요.");
      }
    } catch (caught) {
      if (requestId.current !== id) return;
      updateRoomMessages(roomId, (current) => current.filter((message) => keepAssistant(message, assistantId)));
      if (!controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : "응답을 가져오지 못했습니다.");
      }
    } finally {
      flushChatStore();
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
        status={hydrated ? null : storageError}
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
            <p className="truncate text-xs text-muted-foreground">
              {model}
              <span className="px-1">·</span>
              {mcpSummary}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <AccountMenu />
            <ThemeToggle />
            <Link
              href="/inspector"
              className={buttonVariants({ variant: "outline", size: "sm" })}
              aria-label="MCP 인스펙터"
            >
              <Cable />
              <span className="max-sm:sr-only">인스펙터</span>
            </Link>
          </div>
        </header>

        <MessageList
          messages={messages}
          hydrated={hydrated}
          status={hydrated ? null : storageError}
          streaming={streaming}
          bottomRef={bottomRef}
        />

        {storageError && hydrated ? (
          <div className="mx-auto flex w-full max-w-3xl px-4 pb-2">
            <StorageAlert message={storageError} />
          </div>
        ) : null}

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
          disabled={!hydrated}
          onChange={setDraft}
          onSubmit={handleSubmit}
          onStop={handleStop}
        />
        <p className="mx-auto w-full max-w-3xl px-4 pb-4 text-xs text-muted-foreground">
          대화는 로그인한 이메일 계정의 채팅방으로 Supabase에 저장됩니다. 공용 PC에서는 로그아웃하고, 민감한 내용을
          남기지 마세요. / 는 프롬프트 힌트입니다.
        </p>
      </div>
    </div>
  );
}
