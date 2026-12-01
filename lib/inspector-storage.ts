"use client";

import { useEffect, useSyncExternalStore } from "react";

import { loadInspectorServers, replaceInspectorServers } from "@/lib/inspector-remote";
import type { McpServerConfig } from "@/lib/inspector-types";
import { storageErrorMessage } from "@/lib/supabase/errors";
import { createFlushController } from "@/lib/supabase/flush";

const CHANGE_EVENT = "ai-chat-app:mcp-servers-change";
const EMPTY_SERVERS: McpServerConfig[] = [];

let snapshot: McpServerConfig[] = EMPTY_SERVERS;
let acked: McpServerConfig[] = EMPTY_SERVERS;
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

function subscribe(onStoreChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onStoreChange);
  return () => window.removeEventListener(CHANGE_EVENT, onStoreChange);
}

async function persistSnapshot() {
  if (!ready || serversEqual(acked, snapshot)) return;
  const target = snapshot;
  await replaceInspectorServers(target);
  if (snapshot === target) {
    acked = target;
    try {
      const channel = new BroadcastChannel(CHANGE_EVENT);
      channel.postMessage(target);
      channel.close();
    } catch {
      // 다른 탭 알림이 실패해도 저장은 유지한다.
    }
  }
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
  const loaded = await loadInspectorServers();
  snapshot = loaded.servers;
  acked = loaded.servers;
  ready = true;
  if (loaded.corruptLocal) setStorageError("이 브라우저에 저장된 MCP 서버 설정을 읽지 못했습니다.");
  emitChange();
  const channel = new BroadcastChannel(CHANGE_EVENT);
  channel.onmessage = (event: MessageEvent<McpServerConfig[]>) => {
    if (!Array.isArray(event.data) || !event.data.every(isPeerServer)) return;
    snapshot = event.data;
    acked = event.data;
    emitChange();
  };
  window.addEventListener("pagehide", () => queue.flush());
}

function isPeerServer(value: unknown): value is McpServerConfig {
  if (!value || typeof value !== "object") return false;
  const server = value as Partial<McpServerConfig>;
  return typeof server.id === "string" && typeof server.name === "string" && typeof server.transport === "string";
}

export function useInspectorServers() {
  useEffect(() => {
    void ensureHydrated().catch((error: unknown) => setStorageError(storageErrorMessage(error)));
  }, []);
  const servers = useSyncExternalStore(subscribe, () => snapshot, () => EMPTY_SERVERS);
  const readyNow = useSyncExternalStore(subscribe, () => ready, () => false);
  return { servers, ready: readyNow };
}

export function useInspectorStorageError() {
  return useSyncExternalStore(subscribe, () => storageError, () => null);
}

export function setInspectorServers(servers: McpServerConfig[]) {
  snapshot = servers;
  emitChange();
  queue.schedule();
}

function serversEqual(left: McpServerConfig[], right: McpServerConfig[]) {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}
