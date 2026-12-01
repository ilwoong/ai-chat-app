import { useSyncExternalStore } from "react";

import { IMAGE_DATA_LIMIT, imageMime } from "@/lib/inspector-image";
import type { ChatMessage, ChatRole, ChatRoom, ChatToolCall, ChatToolImage, ChatToolState } from "@/lib/chat-types";

const STORAGE_KEY = "ai-chat-history";
const STORAGE_VERSION = 2;
const TITLE_LIMIT = 40;

export type ChatStore = {
  activeId: string;
  rooms: ChatRoom[];
};

type StoredStore = {
  version: number;
  activeId?: unknown;
  rooms?: unknown;
  messages?: unknown;
};

const CHANGE_EVENT = "ai-chat-history-change";
const EMPTY_STORE: ChatStore = { activeId: "", rooms: [] };
let snapshot: ChatStore | null = null;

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

function isChatMessage(value: unknown): value is ChatMessage {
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

function roomTitle(messages: ChatMessage[]) {
  const first = messages.find((message) => message.role === "user" && message.content.trim());
  if (!first) return "새 대화";
  const text = first.content.trim().replace(/\s+/g, " ");
  return text.length > TITLE_LIMIT ? `${text.slice(0, TITLE_LIMIT)}…` : text;
}

function createRoom(messages: ChatMessage[] = []): ChatRoom {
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

function readStore(): { store: ChatStore; shouldPersist: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { store: { activeId: "", rooms: [createRoom()] }, shouldPersist: true };
    const parsed = JSON.parse(raw) as StoredStore;

    if (parsed.version === 1 && Array.isArray(parsed.messages)) {
      const room = createRoom(parsed.messages.filter(isChatMessage));
      return { store: { activeId: room.id, rooms: [room] }, shouldPersist: true };
    }

    if (parsed.version === STORAGE_VERSION && Array.isArray(parsed.rooms)) {
      const rooms = parsed.rooms.filter(isRoom).map(normalizeRoom);
      if (rooms.length === 0) {
        const room = createRoom();
        return { store: { activeId: room.id, rooms: [room] }, shouldPersist: true };
      }
      const activeId = rooms.some((room) => room.id === parsed.activeId) ? String(parsed.activeId) : rooms[0].id;
      return { store: { activeId, rooms }, shouldPersist: false };
    }
  } catch {
    // Unreadable storage falls through to a fresh room.
  }

  const room = createRoom();
  return { store: { activeId: room.id, rooms: [room] }, shouldPersist: true };
}

function saveStore(store: ChatStore) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, ...store }));
  } catch {
    // Private mode or a full quota should not block the conversation.
  }
}

function emitChange() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function commit(store: ChatStore) {
  snapshot = store;
  saveStore(store);
  emitChange();
}

function getChatSnapshot() {
  if (!snapshot) {
    const loaded = readStore();
    snapshot = loaded.store;
    if (loaded.shouldPersist) saveStore(loaded.store);
  }
  return snapshot;
}

function subscribeChatStore(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback);
  return () => window.removeEventListener(CHANGE_EVENT, callback);
}

export function useChatStore() {
  return useSyncExternalStore(subscribeChatStore, getChatSnapshot, () => EMPTY_STORE);
}

function subscribeToClient() {
  return () => {};
}

export function useIsClient() {
  return useSyncExternalStore(subscribeToClient, () => true, () => false);
}

export function updateRoomMessages(
  roomId: string,
  next: ChatMessage[] | ((current: ChatMessage[]) => ChatMessage[]),
) {
  const store = getChatSnapshot();
  const rooms = store.rooms.map((room) => {
    if (room.id !== roomId) return room;
    const messages = typeof next === "function" ? next(room.messages) : next;
    return {
      ...room,
      messages,
      title: room.customTitle ? room.title : roomTitle(messages),
      updatedAt: new Date().toISOString(),
    };
  });
  commit({ ...store, rooms });
}

export function createChatRoom() {
  const store = getChatSnapshot();
  const room = createRoom();
  commit({ activeId: room.id, rooms: [room, ...store.rooms] });
  return room.id;
}

export function renameChatRoom(id: string, title: string) {
  const trimmed = title.trim().replace(/\s+/g, " ");
  if (!trimmed) return;
  const nextTitle = trimmed.length > TITLE_LIMIT ? `${trimmed.slice(0, TITLE_LIMIT)}…` : trimmed;
  const store = getChatSnapshot();
  const rooms = store.rooms.map((room) =>
    room.id === id
      ? { ...room, title: nextTitle, customTitle: true, updatedAt: new Date().toISOString() }
      : room,
  );
  commit({ ...store, rooms });
}

export function selectChatRoom(id: string) {
  const store = getChatSnapshot();
  if (!store.rooms.some((room) => room.id === id) || store.activeId === id) return;
  commit({ ...store, activeId: id });
}

export function deleteChatRoom(id: string) {
  const store = getChatSnapshot();
  const rooms = store.rooms.filter((room) => room.id !== id);
  if (rooms.length === 0) {
    const room = createRoom();
    commit({ activeId: room.id, rooms: [room] });
    return;
  }
  const activeId =
    store.activeId === id
      ? [...rooms].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0].id
      : store.activeId;
  commit({ activeId, rooms });
}
