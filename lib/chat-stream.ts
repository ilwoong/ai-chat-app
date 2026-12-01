import type { ChatToolCall, ChatToolImage } from "@/lib/chat-types";
import { prepareImage } from "@/lib/inspector-image";

type StreamHandlers = {
  onText: (text: string) => void;
  onTool: (tool: ChatToolCall) => void;
  onToolResult: (result: Pick<ChatToolCall, "id" | "state" | "output" | "images">) => void;
  onError: (message: string) => void;
};

function consumeSseBuffer(buffer: string, handlers: StreamHandlers) {
  const events = buffer.split("\n\n");
  const rest = events.pop() ?? "";

  for (const event of events) {
    const data = event
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .join("\n");
    if (!data || data === "[DONE]") continue;

    let payload: { text?: unknown; error?: unknown; tool?: unknown; toolResult?: unknown };
    try {
      payload = JSON.parse(data) as { text?: unknown; error?: unknown; tool?: unknown; toolResult?: unknown };
    } catch {
      throw new Error("응답 형식을 해석하지 못했습니다.");
    }

    if (typeof payload.error === "string" && payload.error) {
      handlers.onError(payload.error);
      continue;
    }
    const tool = readTool(payload.tool);
    if (tool) handlers.onTool(tool);
    const toolResult = readToolResult(payload.toolResult);
    if (toolResult) handlers.onToolResult(toolResult);
    if (typeof payload.text === "string" && payload.text) {
      handlers.onText(payload.text);
    }
  }

  return rest;
}

function readTool(value: unknown): ChatToolCall | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string") return null;
  return {
    id: value.id,
    serverName: typeof value.serverName === "string" ? value.serverName : "MCP",
    name: value.name,
    arguments: isRecord(value.arguments) ? value.arguments : {},
    state: "running",
  };
}

function readToolResult(value: unknown): Pick<ChatToolCall, "id" | "state" | "output" | "images"> | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  if (value.state !== "completed" && value.state !== "failed") return null;
  const images = readImages(value.images);
  return {
    id: value.id,
    state: value.state,
    ...(typeof value.output === "string" ? { output: value.output } : {}),
    ...(images ? { images } : {}),
  };
}

function readImages(value: unknown): ChatToolImage[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const images = value.flatMap((item) => {
    if (!isRecord(item) || typeof item.mimeType !== "string" || typeof item.data !== "string") return [];
    const prepared = prepareImage(item.mimeType, item.data);
    if (!prepared || prepared === "too-large") return [];
    return [{ mimeType: prepared.mime, data: prepared.data }];
  });
  return images.length > 0 ? images : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function readChatStream(response: Response, handlers: StreamHandlers) {
  if (!response.body) throw new Error("응답 스트림을 읽을 수 없습니다.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    buffer = consumeSseBuffer(buffer, handlers);
  }

  buffer += decoder.decode();
  if (buffer.trim()) consumeSseBuffer(`${buffer}\n\n`, handlers);
}
