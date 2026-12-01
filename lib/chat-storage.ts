"use client";

import { useEffect, useSyncExternalStore } from "react";

import { createRoom, limitRoomTitle, roomTitle } from "@/lib/chat-record";
import { loadChatStore, syncChatStore } from "@/lib/chat-remote";
import type { ChatMessage, ChatStore } from "@/lib/chat-types";
import { storageErrorMessage } from "@/lib/supabase/errors";
import { createFlushController } from "@/lib/supabase/flush";

const CHANGE_EVENT = "ai-chat-history-change";
const EMPTY_STORE: ChatStore = { activeId: "", rooms: [] };

let snapshot: ChatStore = EMPTY_STORE;
let acked: ChatStore = EMPTY_STORE;
let ready = false;
let storageError: string | null = null;
let hydration: Promise<void> | null = null;

const queue = createFlushController({
  write: persistSnapshot,
  onError: (error) => setStorageError(storageErrorMessage(error)),
  onSuccess: () => setStorageError(null),
});

function emitChange() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function setStorageError(message: string | null) {
  if (storageError === message) return;
  storageError = message;
  emitChange();
}

function subscribeChatStore(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback);
  return () => window.removeEventListener(CHANGE_EVENT, callback);
}

function getChatSnapshot() {
  return snapshot;
}

async function persistSnapshot() {
  if (!ready) return;
  const target = snapshot;
  const base = acked;
  if (storesEqual(base, target)) return;
  await syncChatStore(base, target);
  if (snapshot === target) {
    acked = structuredClone(target);
    try {
      publish(target);
    } catch {
      // 다른 탭 알림이 실패해도 저장은 유지한다.
    }
  }
}

function commit(store: ChatStore, immediate = false) {
  snapshot = store;
  emitChange();
  if (immediate) queue.flush();
  else queue.schedule();
}

function ensureHydrated() {
  if (!hydration) {
    hydration = hydrate().catch((error: unknown) => {
      hydration = null;
      throw error;
    });
  }
  return hydration;
}

async function hydrate() {
  const loaded = await loadChatStore();
  let store = loaded.store;
  if (store.rooms.length === 0) {
    const room = createRoom();
    store = { activeId: room.id, rooms: [room] };
    await syncChatStore(loaded.store, store);
  }
  snapshot = store;
  acked = structuredClone(store);
  ready = true;
  if (loaded.corruptLocal) setStorageError("이 브라우저에 저장된 대화를 읽지 못했습니다.");
  emitChange();
  const channel = new BroadcastChannel(CHANGE_EVENT);
  channel.onmessage = (event: MessageEvent<ChatStore>) => {
    if (!event.data || !Array.isArray(event.data.rooms)) return;
    snapshot = event.data;
    acked = structuredClone(event.data);
    emitChange();
  };
  window.addEventListener("pagehide", () => queue.flush());
}

function publish(store: ChatStore) {
  const channel = new BroadcastChannel(CHANGE_EVENT);
  channel.postMessage(store);
  channel.close();
}

export function useChatStore() {
  useEffect(() => {
    void ensureHydrated().catch((error: unknown) => setStorageError(storageErrorMessage(error)));
  }, []);
  return useSyncExternalStore(subscribeChatStore, getChatSnapshot, () => EMPTY_STORE);
}

export function useChatReady() {
  return useSyncExternalStore(subscribeChatStore, () => ready, () => false);
}

export function useChatStorageError() {
  return useSyncExternalStore(subscribeChatStore, () => storageError, () => null);
}

export function flushChatStore() {
  queue.flush();
}

export function updateRoomMessages(
  roomId: string,
  next: ChatMessage[] | ((current: ChatMessage[]) => ChatMessage[]),
) {
  const rooms = snapshot.rooms.map((room) => {
    if (room.id !== roomId) return room;
    const messages = typeof next === "function" ? next(room.messages) : next;
    return {
      ...room,
      messages,
      title: room.customTitle ? room.title : roomTitle(messages),
      updatedAt: new Date().toISOString(),
    };
  });
  commit({ ...snapshot, rooms });
}

export function createChatRoom() {
  const room = createRoom();
  commit({ activeId: room.id, rooms: [room, ...snapshot.rooms] }, true);
  return room.id;
}

export function renameChatRoom(id: string, title: string) {
  const trimmed = title.trim().replace(/\s+/g, " ");
  if (!trimmed) return;
  const nextTitle = limitRoomTitle(trimmed);
  const rooms = snapshot.rooms.map((room) =>
    room.id === id ? { ...room, title: nextTitle, customTitle: true, updatedAt: new Date().toISOString() } : room,
  );
  commit({ ...snapshot, rooms }, true);
}

export function selectChatRoom(id: string) {
  if (!snapshot.rooms.some((room) => room.id === id) || snapshot.activeId === id) return;
  commit({ ...snapshot, activeId: id }, true);
}

export function deleteChatRoom(id: string) {
  const rooms = snapshot.rooms.filter((room) => room.id !== id);
  if (rooms.length === 0) {
    const room = createRoom();
    commit({ activeId: room.id, rooms: [room] }, true);
    return;
  }
  const activeId =
    snapshot.activeId === id ? [...rooms].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0].id : snapshot.activeId;
  commit({ activeId, rooms }, true);
}

function storesEqual(left: ChatStore, right: ChatStore) {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}
