"use client";

import type { RefObject } from "react";

import { MarkdownMessage } from "@/components/chat/markdown-message";
import { ToolCallCard } from "@/components/chat/tool-call-card";
import { StorageAlert } from "@/components/storage-alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { ChatMessage } from "@/lib/chat-types";

type MessageListProps = {
  messages: ChatMessage[];
  hydrated: boolean;
  status?: string | null;
  streaming: boolean;
  bottomRef: RefObject<HTMLDivElement | null>;
};

export function MessageList({ messages, hydrated, status, streaming, bottomRef }: MessageListProps) {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
        {!hydrated ? (
          status ? (
            <StorageAlert message={status} />
          ) : (
            <p className="text-sm text-muted-foreground">대화를 불러오는 중...</p>
          )
        ) : messages.length === 0 ? (
          <div className="flex flex-col gap-2 py-16 text-center">
            <h2 className="text-lg font-medium">대화를 시작해 보세요</h2>
            <p className="text-sm text-muted-foreground">
              메시지를 보내면 Gemini 응답이 이 자리에 순서대로 나타납니다.
            </p>
          </div>
        ) : (
          <ol className="flex flex-col gap-4" aria-live="polite" aria-relevant="additions text">
            {messages.map((message) => {
              const isUser = message.role === "user";
              const pending = !isUser && streaming && !message.content && !message.toolCalls?.length;
              return (
                <li key={message.id} className={isUser ? "flex justify-end" : "flex justify-start"}>
                  <article
                    className={
                      isUser
                        ? "max-w-[85%] rounded-2xl bg-primary px-3 py-2 text-sm whitespace-pre-wrap text-primary-foreground"
                        : "min-w-0 w-full rounded-2xl bg-muted px-3 py-2 text-sm text-foreground"
                    }
                  >
                    <span className="sr-only">{isUser ? "나" : "AI"}: </span>
                    {pending ? (
                      <span className="text-muted-foreground">답변을 작성하는 중...</span>
                    ) : isUser ? (
                      message.content
                    ) : (
                      <div className="flex flex-col gap-3">
                        {message.toolCalls?.map((call) => (
                          <ToolCallCard key={call.id} call={call} />
                        ))}
                        {message.content ? (
                          <MarkdownMessage content={message.content} />
                        ) : streaming ? (
                          <span className="text-muted-foreground">답변을 작성하는 중...</span>
                        ) : null}
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
        )}
        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  );
}
