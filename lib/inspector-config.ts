import type { KeyValuePair, McpServerConfig, McpTransport } from "@/lib/inspector-types";

type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function transportLabel(transport: McpTransport) {
  return transport === "stdio" ? "STDIO" : "Streamable HTTP";
}

export function serverSummary(server: McpServerConfig) {
  if (server.transport === "stdio") {
    const parts = [server.command.trim(), ...server.args.map((arg) => arg.trim()).filter(Boolean)];
    return parts.filter(Boolean).join(" ") || "명령 없음";
  }
  return server.url.trim() || "URL 없음";
}

export function validateServer(server: McpServerConfig, servers: McpServerConfig[]) {
  const errors: Record<string, string> = {};
  const name = server.name.trim();
  if (!name) {
    errors.name = "이름을 입력하세요.";
  } else if (servers.some((item) => item.id !== server.id && item.name.trim() === name)) {
    errors.name = "같은 이름이 이미 있습니다.";
  }

  if (server.transport === "stdio") {
    if (!server.command.trim()) errors.command = "명령을 입력하세요.";
    return errors;
  }

  const urlText = server.url.trim();
  if (!urlText) {
    errors.url = "URL을 입력하세요.";
    return errors;
  }
  try {
    const url = new URL(urlText);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      errors.url = "http 또는 https URL을 입력하세요.";
    }
  } catch {
    errors.url = "올바른 URL을 입력하세요.";
  }
  return errors;
}

export function serializeServers(servers: McpServerConfig[]) {
  const mcpServers: Record<string, Record<string, unknown>> = {};
  const used = new Set<string>();

  servers.forEach((server) => {
    const base = server.name.trim() || "server";
    let key = base;
    let index = 2;
    while (used.has(key)) {
      key = `${base}-${index}`;
      index += 1;
    }
    used.add(key);
    mcpServers[key] = toExportEntry(server);
  });

  return JSON.stringify({ mcpServers }, null, 2);
}

export function parseServers(text: string): ParseResult<McpServerConfig[]> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "JSON 형식이 올바르지 않습니다." };
  }
  if (!isRecord(parsed) || !isRecord(parsed.mcpServers)) {
    return { ok: false, error: "최상위에 mcpServers 객체가 필요합니다." };
  }

  const servers: McpServerConfig[] = [];
  for (const [name, entry] of Object.entries(parsed.mcpServers)) {
    const server = parseServer(name, entry);
    if (!server.ok) return server;
    servers.push(server.value);
  }
  return { ok: true, value: servers };
}

export function isServerConfig(value: unknown): value is McpServerConfig {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.transport === "stdio" || value.transport === "streamable-http") &&
    typeof value.command === "string" &&
    Array.isArray(value.args) &&
    value.args.every((arg) => typeof arg === "string") &&
    Array.isArray(value.env) &&
    value.env.every(isPair) &&
    typeof value.url === "string" &&
    Array.isArray(value.headers) &&
    value.headers.every(isPair)
  );
}

function toExportEntry(server: McpServerConfig) {
  if (server.transport === "stdio") {
    const entry: Record<string, unknown> = {
      type: "stdio",
      command: server.command.trim(),
    };
    const args = server.args.map((arg) => arg.trim()).filter(Boolean);
    const env = pairsToRecord(server.env);
    if (args.length > 0) entry.args = args;
    if (Object.keys(env).length > 0) entry.env = env;
    return entry;
  }

  const entry: Record<string, unknown> = {
    type: "streamable-http",
    url: server.url.trim(),
  };
  const headers = pairsToRecord(server.headers);
  if (Object.keys(headers).length > 0) entry.headers = headers;
  return entry;
}

function parseServer(name: string, entry: unknown): ParseResult<McpServerConfig> {
  const label = name.trim() || "이름 없는 서버";
  if (!name.trim()) return { ok: false, error: "서버 이름이 비어 있습니다." };
  if (!isRecord(entry)) return { ok: false, error: `${label} 설정은 객체여야 합니다.` };

  const transport = resolveTransport(label, entry);
  if (!transport.ok) return transport;

  const args = readStringArray(entry.args, `${label}의 args`);
  if (!args.ok) return args;
  const env = readStringRecord(entry.env, `${label}의 env`);
  if (!env.ok) return env;
  const headers = readStringRecord(entry.headers, `${label}의 headers`);
  if (!headers.ok) return headers;

  if (transport.value === "stdio") {
    if (typeof entry.command !== "string" || !entry.command.trim()) {
      return { ok: false, error: `${label}의 command가 필요합니다.` };
    }
    return {
      ok: true,
      value: {
        id: crypto.randomUUID(),
        name: name.trim(),
        transport: "stdio",
        command: entry.command,
        args: args.value,
        env: toPairs(env.value),
        url: "",
        headers: [],
      },
    };
  }

  if (typeof entry.url !== "string" || !entry.url.trim()) {
    return { ok: false, error: `${label}의 url이 필요합니다.` };
  }
  return {
    ok: true,
    value: {
      id: crypto.randomUUID(),
      name: name.trim(),
      transport: "streamable-http",
      command: "",
      args: [],
      env: [],
      url: entry.url,
      headers: toPairs(headers.value),
    },
  };
}

function resolveTransport(label: string, entry: Record<string, unknown>): ParseResult<McpTransport> {
  const declared =
    typeof entry.type === "string" ? entry.type : typeof entry.transport === "string" ? entry.transport : undefined;
  if (declared === "sse") {
    return { ok: false, error: `${label}의 SSE 전송은 지원하지 않습니다.` };
  }
  if (declared === "stdio") return { ok: true, value: "stdio" };
  if (declared === "http" || declared === "streamable-http" || declared === "streamable_http") {
    return { ok: true, value: "streamable-http" };
  }
  if (declared) return { ok: false, error: `${label}의 type "${declared}"은 지원하지 않습니다.` };

  const hasCommand = typeof entry.command === "string" && entry.command.trim() !== "";
  const hasUrl = typeof entry.url === "string" && entry.url.trim() !== "";
  if (hasCommand && hasUrl) {
    return { ok: false, error: `${label}에 command와 url이 함께 있으면 type이 필요합니다.` };
  }
  if (hasUrl) return { ok: true, value: "streamable-http" };
  if (hasCommand) return { ok: true, value: "stdio" };
  return { ok: false, error: `${label}에 command 또는 url이 필요합니다.` };
}

function readStringArray(value: unknown, label: string): ParseResult<string[]> {
  if (value === undefined) return { ok: true, value: [] };
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return { ok: false, error: `${label}는 문자열 배열이어야 합니다.` };
  }
  return { ok: true, value };
}

function readStringRecord(value: unknown, label: string): ParseResult<Record<string, string>> {
  if (value === undefined) return { ok: true, value: {} };
  if (!isRecord(value)) return { ok: false, error: `${label}는 문자열 객체여야 합니다.` };
  const record: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string") return { ok: false, error: `${label}.${key} 값은 문자열이어야 합니다.` };
    record[key] = entry;
  }
  return { ok: true, value: record };
}

function pairsToRecord(pairs: KeyValuePair[]) {
  const record: Record<string, string> = {};
  for (const pair of pairs) {
    const key = pair.key.trim();
    if (!key) continue;
    record[key] = pair.value;
  }
  return record;
}

function toPairs(record: Record<string, string>): KeyValuePair[] {
  return Object.entries(record).map(([key, value]) => ({
    id: crypto.randomUUID(),
    key,
    value,
  }));
}

function isPair(value: unknown): value is KeyValuePair {
  if (!isRecord(value)) return false;
  return typeof value.id === "string" && typeof value.key === "string" && typeof value.value === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
