"use client";

import { isServerConfig } from "@/lib/inspector-config";
import type { McpServerConfig } from "@/lib/inspector-types";
import { getSupabase } from "@/lib/supabase/browser";
import { ensureUserId } from "@/lib/supabase/session";

const STORAGE_KEY = "ai-chat-app:mcp-servers";

type ServerRow = {
  id: string;
  name: string;
  transport: string;
  command: string;
  args: unknown;
  env: unknown;
  url: string;
  headers: unknown;
};

export async function loadInspectorServers() {
  const remote = await fetchRemote();
  const local = readLocalServers();
  if (local === "corrupt") return { servers: remote, corruptLocal: remote.length === 0 };
  if (!local) return { servers: remote, corruptLocal: false };

  const known = new Set(remote.map((server) => server.id));
  const extra = local.filter((server) => !known.has(server.id));
  const shouldWrite = remote.length === 0 ? local.length > 0 : extra.length > 0;
  const servers = shouldWrite ? (remote.length === 0 ? local : [...remote, ...extra]) : remote;
  if (shouldWrite) await replaceInspectorServers(servers);
  localStorage.removeItem(STORAGE_KEY);
  return { servers, corruptLocal: false };
}

export async function replaceInspectorServers(servers: McpServerConfig[]) {
  const supabase = getSupabase();
  await ensureUserId();
  const { error } = await supabase.rpc("replace_mcp_servers", {
    servers: servers.map((server) => ({
      id: server.id,
      name: server.name,
      transport: server.transport,
      command: server.command,
      args: server.args,
      env: server.env,
      url: server.url,
      headers: server.headers,
    })),
  });
  if (error) throw error;
}

async function fetchRemote() {
  const supabase = getSupabase();
  await ensureUserId();
  const { data, error } = await supabase
    .from("mcp_servers")
    .select("id, name, transport, command, args, env, url, headers, position")
    .order("position", { ascending: true });
  if (error) throw error;
  return (data ?? []).flatMap((row) => {
    const server = toServer(row as ServerRow);
    return server ? [server] : [];
  });
}

function toServer(row: ServerRow): McpServerConfig | null {
  const candidate = {
    id: row.id,
    name: row.name,
    transport: row.transport,
    command: row.command,
    args: row.args,
    env: row.env,
    url: row.url,
    headers: row.headers,
  };
  return isServerConfig(candidate) ? candidate : null;
}

function readLocalServers(): McpServerConfig[] | null | "corrupt" {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: unknown; servers?: unknown };
    if (parsed.version !== 1 || !Array.isArray(parsed.servers) || !parsed.servers.every(isServerConfig)) {
      return "corrupt";
    }
    return parsed.servers;
  } catch {
    return "corrupt";
  }
}
