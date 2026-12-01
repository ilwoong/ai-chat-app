"use client";

import type {
  CapabilityCatalog,
  McpServerConfig,
  PromptGetResult,
  ResourceReadResult,
  SessionSnapshot,
  ToolCallResult,
} from "@/lib/inspector-types";
import { authorizedInit } from "@/lib/supabase/session";

export class InspectorRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "InspectorRequestError";
    this.status = status;
  }
}

export function isInspectorAbort(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}

export type LiveInspectorSession = SessionSnapshot & { serverId: string };

export function connectInspector(server: McpServerConfig, signal: AbortSignal) {
  return requestJson<SessionSnapshot>("/api/mcp/sessions", signal, { body: server });
}

export function loadLiveInspectorSessions(signal: AbortSignal) {
  return requestJson<{ servers: LiveInspectorSession[] }>("/api/mcp/sessions", signal, { method: "GET" });
}

export function refreshInspectorCatalog(sessionId: string, signal: AbortSignal) {
  return requestJson<{ catalog: CapabilityCatalog }>(sessionPath(sessionId, "catalog"), signal).then(
    (result) => result.catalog,
  );
}

export function callInspectorTool(
  sessionId: string,
  name: string,
  args: Record<string, unknown>,
  signal: AbortSignal,
) {
  return requestJson<ToolCallResult>(sessionPath(sessionId, "tools"), signal, {
    body: { name, arguments: args },
  });
}

export function readInspectorResource(sessionId: string, uri: string, signal: AbortSignal) {
  return requestJson<ResourceReadResult>(sessionPath(sessionId, "resources"), signal, { body: { uri } });
}

export function getInspectorPrompt(
  sessionId: string,
  name: string,
  args: Record<string, string>,
  signal: AbortSignal,
) {
  return requestJson<PromptGetResult>(sessionPath(sessionId, "prompts"), signal, {
    body: { name, arguments: args },
  });
}

export async function releaseInspectorSession(sessionId: string) {
  try {
    await fetch(sessionPath(sessionId), await authorizedInit({ method: "DELETE" }));
  } catch {
    // The server also closes an idle session on its own.
  }
}

function sessionPath(sessionId: string, action?: string) {
  const base = `/api/mcp/sessions/${encodeURIComponent(sessionId)}`;
  return action ? `${base}/${action}` : base;
}

async function requestJson<T>(path: string, signal: AbortSignal, init?: { method?: string; body?: unknown }) {
  let response: Response;
  try {
    response = await fetch(
      path,
      await authorizedInit({
        method: init?.method ?? "POST",
        headers: init?.body === undefined ? undefined : { "content-type": "application/json" },
        body: init?.body === undefined ? undefined : JSON.stringify(init.body),
        signal,
      }),
    );
  } catch (error) {
    if (isInspectorAbort(error)) throw error;
    throw new InspectorRequestError("인스펙터 서버에 연결하지 못했습니다.", 0);
  }

  if (response.status === 499) throw new DOMException("The operation was aborted.", "AbortError");
  if (!response.ok) throw new InspectorRequestError(await errorMessage(response), response.status);
  return (await response.json()) as T;
}

async function errorMessage(response: Response) {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === "string" && body.error.trim()) return body.error;
  } catch {
    // The response body is not JSON.
  }
  return "요청을 처리하지 못했습니다.";
}
