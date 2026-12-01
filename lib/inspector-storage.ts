"use client";

import { loadInspectorServers, replaceInspectorServers } from "@/lib/inspector-remote";
import type { McpServerConfig } from "@/lib/inspector-types";
import { createRemoteStore } from "@/lib/remote-store";

const serversStore = createRemoteStore<McpServerConfig[]>({
  channel: "ai-chat-app:mcp-servers-change",
  empty: [],
  corruptMessage: "이 브라우저에 저장된 MCP 서버 설정을 읽지 못했습니다.",
  async load() {
    const loaded = await loadInspectorServers();
    return { value: loaded.servers, corruptLocal: loaded.corruptLocal };
  },
  persist: (_base, target) => replaceInspectorServers(target),
  acceptPeer: (value): value is McpServerConfig[] => Array.isArray(value) && value.every(isPeerServer),
});

function isPeerServer(value: unknown): value is McpServerConfig {
  if (!value || typeof value !== "object") return false;
  const server = value as Partial<McpServerConfig>;
  return typeof server.id === "string" && typeof server.name === "string" && typeof server.transport === "string";
}

export function useInspectorServers() {
  const servers = serversStore.useSnapshot();
  const ready = serversStore.useReady();
  return { servers, ready };
}

export function useInspectorStorageError() {
  return serversStore.useStorageError();
}

export function setInspectorServers(servers: McpServerConfig[]) {
  serversStore.commit(servers);
}

export function resetInspectorStore() {
  serversStore.reset();
}
