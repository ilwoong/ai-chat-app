import { IMAGE_DATA_LIMIT, imageMime } from "@/lib/inspector-image";
import type { ChatMessage, ChatRole, ChatRoom, ChatStore, ChatToolCall, ChatToolImage, ChatToolState } from "@/lib/chat-types";

export const CHAT_STORAGE_KEY = "ai-chat-history";
const STORAGE_VERSION = 2;
const TITLE_LIMIT = 40;

type StoredStore = {
  version: number;
  activeId?: unknown;
  rooms?: unknown;
  messages?: unknown;
};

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

function normalizeRoom(room: ChatRoom): ChatRoom {
  return { ...room, customTitle: room.customTitle === true };
}

function isRoom(value: unknown): value is ChatRoom {
  if (!value || typeof value !== "object") return false;
  const room = value as Partial<ChatRoom>;
  return (
    typeof room.id === "string" &&
    typeof room.title === "string" &&
    typeof room.createdAt === "string" &&
    typeof room.updatedAt === "string" &&
    Array.isArray(room.messages) &&
    room.messages.every(isChatMessage)
  );
}

export function readLocalChat(): ChatStore | null | "corrupt" {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredStore;

    if (parsed.version === 1 && Array.isArray(parsed.messages)) {
      const room = createRoom(parsed.messages.filter(isChatMessage));
      return { activeId: room.id, rooms: [room] };
    }

    if (parsed.version === STORAGE_VERSION && Array.isArray(parsed.rooms)) {
      const rooms = parsed.rooms.filter(isRoom).map(normalizeRoom);
      if (rooms.length === 0) return { activeId: "", rooms: [] };
      const activeId = rooms.some((room) => room.id === parsed.activeId) ? String(parsed.activeId) : rooms[0].id;
      return { activeId, rooms };
    }
  } catch {
    return "corrupt";
  }

  return "corrupt";
}

export function limitRoomTitle(title: string) {
  return title.length > TITLE_LIMIT ? `${title.slice(0, TITLE_LIMIT)}…` : title;
}
