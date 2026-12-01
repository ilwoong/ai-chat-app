import { Wrench } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { imageDataUrl } from "@/lib/inspector-image";
import type { ChatToolCall } from "@/lib/chat-types";

const STATE_LABEL = {
  running: "실행 중",
  completed: "완료",
  failed: "실패",
} as const;

export function ToolCallCard({ call }: { call: ChatToolCall }) {
  const parameters = Object.keys(call.arguments).length > 0 ? JSON.stringify(call.arguments, null, 2) : "매개변수 없음";
  return (
    <article className="rounded-lg border bg-background px-3 py-2" aria-label={`${call.name} 도구 호출`}>
      <div className="flex flex-wrap items-center gap-2">
        <Wrench className="size-3.5 text-muted-foreground" aria-hidden="true" />
        <span className="font-mono text-xs font-medium">{call.name}</span>
        <Badge variant="outline">{call.serverName}</Badge>
        <span className={call.state === "failed" ? "ml-auto text-xs text-destructive" : "ml-auto text-xs text-muted-foreground"}>
          {STATE_LABEL[call.state]}
        </span>
      </div>
      <pre className="mt-2 overflow-auto font-mono text-xs whitespace-pre-wrap break-all text-muted-foreground">
        {parameters}
      </pre>
      {call.images?.map((image, index) => {
        const src = imageDataUrl(image.mimeType, image.data);
        if (!src) return null;
        return (
          <figure key={`${image.mimeType}-${index}`} className="mt-2">
            {/* MCP data URLs have unknown dimensions, so next/image cannot own them. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={`${call.name} 결과 이미지`}
              className="max-h-96 w-auto max-w-full rounded-lg border bg-background object-contain"
            />
          </figure>
        );
      })}
      {call.output ? (
        <p className={call.state === "failed" ? "mt-2 text-xs whitespace-pre-wrap break-all text-destructive" : "mt-2 text-xs whitespace-pre-wrap break-all"}>
          {call.output}
        </p>
      ) : null}
    </article>
  );
}
