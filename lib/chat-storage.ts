"use client";

import { createRoom, limitRoomTitle, roomTitle } from "@/lib/chat-record";
import { loadChatStore, syncChatStore } from "@/lib/chat-remote";
import type { ChatMessage, ChatStore } from "@/lib/chat-types";
import { createRemoteStore } from "@/lib/remote-store";

const EMPTY_STORE: ChatStore = { activeId: "", rooms: [] };

const chatStore = createRemoteStore<ChatStore>({
  channel: "ai-chat-history-change",
  empty: EMPTY_STORE,
  corruptMessage: "이 브라우저에 저장된 대화를 읽지 못했습니다.",
  async load() {
    const loaded = await loadChatStore();
    let store = loaded.store;
    if (store.rooms.length === 0) {
      const room = createRoom();
      store = { activeId: room.id, rooms: [room] };
      await syncChatStore(loaded.store, store);
    }
    return { value: store, corruptLocal: loaded.corruptLocal };
  },
  persist: (base, target) => syncChatStore(base, target),
  acceptPeer: (value): value is ChatStore =>
    Boolean(value) && typeof value === "object" && Array.isArray((value as ChatStore).rooms),
});

export function useChatStore() {
  return chatStore.useSnapshot();
}

export function useChatReady() {
  return chatStore.useReady();
}

export function useChatStorageError() {
  return chatStore.useStorageError();
}

export function flushChatStore() {
  chatStore.flush();
}

export function resetChatStore() {
  chatStore.reset();
}

export function updateRoomMessages(
  roomId: string,
  next: ChatMessage[] | ((current: ChatMessage[]) => ChatMessage[]),
) {
  const current = chatStore.getSnapshot();
  const rooms = current.rooms.map((room) => {
    if (room.id !== roomId) return room;
    const messages = typeof next === "function" ? next(room.messages) : next;
    return {
      ...room,
      messages,
      title: room.customTitle ? room.title : roomTitle(messages),
      updatedAt: new Date().toISOString(),
    };
  });
  chatStore.commit({ ...current, rooms });
}

export function createChatRoom() {
  const room = createRoom();
  const current = chatStore.getSnapshot();
  chatStore.commit({ activeId: room.id, rooms: [room, ...current.rooms] }, true);
  return room.id;
}

export function renameChatRoom(id: string, title: string) {
  const trimmed = title.trim().replace(/\s+/g, " ");
  if (!trimmed) return;
  const current = chatStore.getSnapshot();
  const nextTitle = limitRoomTitle(trimmed);
  const rooms = current.rooms.map((room) =>
    room.id === id ? { ...room, title: nextTitle, customTitle: true, updatedAt: new Date().toISOString() } : room,
  );
  chatStore.commit({ ...current, rooms }, true);
}

export function selectChatRoom(id: string) {
  const current = chatStore.getSnapshot();
  if (!current.rooms.some((room) => room.id === id) || current.activeId === id) return;
  chatStore.commit({ ...current, activeId: id }, true);
}

export function deleteChatRoom(id: string) {
  const current = chatStore.getSnapshot();
  const rooms = current.rooms.filter((room) => room.id !== id);
  if (rooms.length === 0) {
    const room = createRoom();
    chatStore.commit({ activeId: room.id, rooms: [room] }, true);
    return;
  }
  const activeId =
    current.activeId === id ? [...rooms].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0].id : current.activeId;
  chatStore.commit({ activeId, rooms }, true);
}
