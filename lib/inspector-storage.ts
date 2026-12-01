"use client";

import { useSyncExternalStore } from "react";

import { isServerConfig } from "@/lib/inspector-config";
import type { McpServerConfig } from "@/lib/inspector-types";

const STORAGE_KEY = "ai-chat-app:mcp-servers";
const CHANGE_EVENT = "ai-chat-app:mcp-servers-change";
const EMPTY_SERVERS: McpServerConfig[] = [];

let cache: McpServerConfig[] | null = null;

function subscribe(onStoreChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cache = null;
    onStoreChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
  };
}

function readServers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_SERVERS;
    const parsed = JSON.parse(raw) as { version?: unknown; servers?: unknown };
    if (parsed.version !== 1 || !Array.isArray(parsed.servers) || !parsed.servers.every(isServerConfig)) {
      return EMPTY_SERVERS;
    }
    return parsed.servers;
  } catch {
    return EMPTY_SERVERS;
  }
}

function getSnapshot() {
  if (!cache) cache = readServers();
  return cache;
}

function subscribeReady() {
  return () => {};
}

export function useInspectorServers() {
  const servers = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_SERVERS);
  const ready = useSyncExternalStore(subscribeReady, () => true, () => false);
  return { servers, ready };
}

export function setInspectorServers(servers: McpServerConfig[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, servers }));
  cache = servers;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
