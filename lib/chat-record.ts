import { IMAGE_DATA_LIMIT, imageMime } from "@/lib/inspector-image";
import type { ChatMessage, ChatRole, ChatRoom, ChatToolCall, ChatToolImage, ChatToolState } from "@/lib/chat-types";

export const CHAT_STORAGE_KEY = "ai-chat-history";
const TITLE_LIMIT = 40;

function isRole(value: unknown): value is ChatRole {
  return value === "user" || value === "assistant";
}

function isToolState(value: unknown): value is ChatToolState {
  return value === "running" || value === "completed" || value === "failed";
}

function isToolImage(value: unknown): value is ChatToolImage {
  if (!value || typeof value !== "object") return false;
  const image = value as Partial<ChatToolImage>;
  return (
    imageMime(image.mimeType) !== null &&
    typeof image.data === "string" &&
    image.data.length > 0 &&
    image.data.length <= IMAGE_DATA_LIMIT
  );
}

function isToolCall(value: unknown): value is ChatToolCall {
  if (!value || typeof value !== "object") return false;
  const call = value as Partial<ChatToolCall>;
  return (
    typeof call.id === "string" &&
    typeof call.serverName === "string" &&
    typeof call.name === "string" &&
    isToolState(call.state) &&
    !!call.arguments &&
    typeof call.arguments === "object" &&
    !Array.isArray(call.arguments) &&
    (call.output === undefined || typeof call.output === "string") &&
    (call.images === undefined || (Array.isArray(call.images) && call.images.every(isToolImage)))
  );
}

export function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Partial<ChatMessage>;
  const toolCalls = message.toolCalls;
  return (
    typeof message.id === "string" &&
    isRole(message.role) &&
    typeof message.content === "string" &&
    typeof message.createdAt === "string" &&
    (toolCalls === undefined || (Array.isArray(toolCalls) && toolCalls.every(isToolCall)))
  );
}

export function roomTitle(messages: ChatMessage[]) {
  const first = messages.find((message) => message.role === "user" && message.content.trim());
  if (!first) return "새 대화";
  const text = first.content.trim().replace(/\s+/g, " ");
  return text.length > TITLE_LIMIT ? `${text.slice(0, TITLE_LIMIT)}…` : text;
}

export function createRoom(messages: ChatMessage[] = []): ChatRoom {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: roomTitle(messages),
    customTitle: false,
    createdAt: now,
    updatedAt: now,
    messages,
  };
}

export function limitRoomTitle(title: string) {
  return title.length > TITLE_LIMIT ? `${title.slice(0, TITLE_LIMIT)}…` : title;
}
