import { Client, SdkError, SdkErrorCode, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { StdioClientTransport, getDefaultEnvironment } from "@modelcontextprotocol/client/stdio";

import type { CapabilityCatalog, KeyValuePair, McpServerConfig, SessionSnapshot, ToolDefinition } from "@/lib/inspector-types";
import { readCatalog, toolDefinition } from "@/lib/mcp/catalog";
import { McpRouteError, abortError, isAbortError } from "@/lib/mcp/errors";

const IDLE_MS = 30 * 60 * 1000;
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type LiveSession = {
  id: string;
  serverId: string;
  serverName: string;
  key: string;
  tools?: ToolDefinition[];
  catalog?: CapabilityCatalog;
  serverVersion?: string;
  instructions?: string;
  client: Client;
  closeTransport: () => Promise<void>;
  createdAt: number;
  lastUsed: number;
  queue: Promise<void>;
  closed: boolean;
  timer?: ReturnType<typeof setTimeout>;
};

type SessionStore = {
  sessions: Map<string, LiveSession>;
  byServer: Map<string, string>;
  openings: Map<string, Promise<void>>;
};

const globalStore = globalThis as typeof globalThis & { __aiChatMcpSessions?: SessionStore };

function store() {
  globalStore.__aiChatMcpSessions ??= {
    sessions: new Map(),
    byServer: new Map(),
    openings: new Map(),
  };
  return globalStore.__aiChatMcpSessions;
}

export function openSession(config: McpServerConfig, signal: AbortSignal) {
  const key = connectionKey(config);
  return enqueue(config.id, async () => {
    const current = liveSession(config.id);
    if (current?.key === key) {
      try {
        return await snapshot(current, signal);
      } catch (error) {
        if (signal.aborted || isAbortError(error)) throw error;
        await closeSession(current.id).catch(() => undefined);
      }
    } else {
      await closeByServer(config.id);
    }

    const connected = await connectClient(config, signal);
    const session: LiveSession = {
      id: crypto.randomUUID(),
      serverId: config.id,
      serverName: config.name.trim() || "MCP",
      key,
      client: connected.client,
      closeTransport: connected.closeTransport,
      createdAt: Date.now(),
      lastUsed: Date.now(),
      queue: Promise.resolve(),
      closed: false,
    };
    remember(session);
    try {
      return await snapshot(session, signal);
    } catch (error) {
      await closeSession(session.id).catch(() => undefined);
      throw error;
    }
  });
}

export function withSession<T>(id: string, signal: AbortSignal, run: (client: Client, signal: AbortSignal) => Promise<T>) {
  const session = take(id);
  const job = session.queue.then(() => {
    if (signal.aborted) throw abortError();
    if (session.closed) throw missingSession();
    touch(session);
    return run(session.client, signal);
  });
  session.queue = job.then(
    () => undefined,
    () => undefined,
  );
  return job;
}

export async function closeSession(id: string) {
  if (!SESSION_ID.test(id)) throw missingSession();
  const session = store().sessions.get(id);
  if (!session || session.closed) return;
  session.closed = true;
  if (session.timer) clearTimeout(session.timer);
  const sessions = store();
  sessions.sessions.delete(id);
  if (sessions.byServer.get(session.serverId) === id) sessions.byServer.delete(session.serverId);
  await session.closeTransport().catch(() => undefined);
}

function enqueue<T>(serverId: string, task: () => Promise<T>) {
  const sessions = store();
  const previous = sessions.openings.get(serverId) ?? Promise.resolve();
  const current = previous.then(task, task);
  sessions.openings.set(
    serverId,
    current.then(
      () => undefined,
      () => undefined,
    ),
  );
  return current;
}

async function closeByServer(serverId: string) {
  const id = store().byServer.get(serverId);
  if (id) await closeSession(id);
}

function liveSession(serverId: string) {
  const id = store().byServer.get(serverId);
  if (!id) return null;
  const session = store().sessions.get(id);
  if (!session || session.closed || Date.now() - session.lastUsed > IDLE_MS) return null;
  return session;
}

export async function listLiveSessions(signal: AbortSignal) {
  const now = Date.now();
  const live = [...store().sessions.values()].filter(
    (session) => !session.closed && now - session.lastUsed <= IDLE_MS,
  );
  const sessions: (SessionSnapshot & { serverId: string; serverName: string })[] = [];
  for (const session of live) {
    try {
      const current = session.catalog
        ? {
            sessionId: session.id,
            serverVersion: session.serverVersion,
            instructions: session.instructions,
            catalog: session.catalog,
          }
        : await snapshot(session, signal);
      sessions.push({
        serverId: session.serverId,
        serverName: session.serverName || "MCP",
        ...current,
      });
    } catch (error) {
      if (signal.aborted || isAbortError(error)) throw error;
    }
  }
  return sessions;
}

export async function listConnectedTools(signal: AbortSignal) {
  const now = Date.now();
  const live = [...store().sessions.values()].filter(
    (session) => !session.closed && now - session.lastUsed <= IDLE_MS,
  );
  const connected: { serverName: string; sessionId: string; tools: ToolDefinition[] }[] = [];
  for (const session of live) {
    if (!session.tools) {
      try {
        session.tools = await withSession(session.id, signal, async (client, active) => {
          const listed = await client.listTools(undefined, { signal: active });
          return listed.tools.map(toolDefinition);
        });
      } catch (error) {
        if (signal.aborted || isAbortError(error)) throw error;
        continue;
      }
    }
    if (session.tools.length === 0) continue;
    connected.push({
      sessionId: session.id,
      serverName: session.serverName || "MCP",
      tools: session.tools,
    });
  }
  return connected;
}

async function snapshot(session: LiveSession, signal: AbortSignal) {
  return withSession(session.id, signal, async (client, active) => {
    const catalog = await readCatalog(client, active);
    const version = client.getServerVersion();
    const instructions = client.getInstructions()?.trim();
    session.tools = catalog.tools;
    session.catalog = catalog;
    session.serverVersion = version ? `${version.name} ${version.version}` : undefined;
    session.instructions = instructions || undefined;
    const listed: SessionSnapshot = {
      sessionId: session.id,
      serverVersion: session.serverVersion,
      instructions: session.instructions,
      catalog,
    };
    return listed;
  });
}

function connectionKey(config: McpServerConfig) {
  return JSON.stringify({
    transport: config.transport,
    command: config.command.trim(),
    args: config.args.map((arg) => arg.trim()).filter(Boolean),
    env: pairs(config.env),
    url: config.url.trim(),
    headers: pairs(config.headers),
  });
}

async function connectClient(config: McpServerConfig, signal: AbortSignal) {
  const client = new Client(
    { name: "ai-chat-app", version: "0.1.0" },
    { versionNegotiation: { mode: "auto", probe: { timeoutMs: 8_000 } } },
  );
  const http = config.transport === "streamable-http";
  const transport = http
    ? new StreamableHTTPClientTransport(new URL(config.url.trim()), {
        requestInit: { headers: pairs(config.headers) },
      })
    : new StdioClientTransport({
        command: config.command.trim(),
        args: config.args.map((arg) => arg.trim()).filter(Boolean),
        env: { ...getDefaultEnvironment(), ...pairs(config.env) },
      });
  const closeTransport = async () => {
    if (transport instanceof StreamableHTTPClientTransport) {
      await transport.terminateSession().catch(() => undefined);
    }
    await client.close();
  };
  try {
    await client.connect(transport, { signal });
    return { client, closeTransport };
  } catch (error) {
    await closeTransport().catch(() => undefined);
    if (signal.aborted || isAbortError(error)) throw abortError();
    if (!http && error instanceof SdkError && error.code === SdkErrorCode.ConnectionClosed) {
      throw new McpRouteError("명령을 실행하지 못했습니다. 실행 파일 이름을 확인해 주세요.", 400);
    }
    throw error;
  }
}

function remember(session: LiveSession) {
  const sessions = store();
  sessions.sessions.set(session.id, session);
  sessions.byServer.set(session.serverId, session.id);
  touch(session);
}

function take(id: string) {
  if (!SESSION_ID.test(id)) throw missingSession();
  const session = store().sessions.get(id);
  if (!session || session.closed) throw missingSession();
  if (Date.now() - session.lastUsed > IDLE_MS) {
    void closeSession(id);
    throw expiredSession();
  }
  return session;
}

function touch(session: LiveSession) {
  session.lastUsed = Date.now();
  if (session.timer) clearTimeout(session.timer);
  const timer = setTimeout(() => {
    void closeSession(session.id);
  }, IDLE_MS);
  timer.unref?.();
  session.timer = timer;
}

function pairs(entries: KeyValuePair[]) {
  const record: Record<string, string> = {};
  for (const entry of entries) {
    const key = entry.key.trim();
    if (!key) continue;
    record[key] = entry.value;
  }
  return record;
}

function missingSession() {
  return new McpRouteError("세션을 찾을 수 없습니다. 다시 연결해 주세요.", 404);
}

function expiredSession() {
  return new McpRouteError("세션이 만료되었습니다. 다시 연결해 주세요.", 404);
}
