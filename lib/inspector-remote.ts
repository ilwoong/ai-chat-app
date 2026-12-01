"use client";

import { isServerConfig } from "@/lib/inspector-config";
import type { McpServerConfig } from "@/lib/inspector-types";
import { getSupabase } from "@/lib/supabase/browser";
import { requireUserId } from "@/lib/supabase/session";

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
  const servers = await fetchRemote();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 예전 브라우저 저장소를 지우지 못해도 계정 설정은 유지한다.
  }
  return { servers, corruptLocal: false };
}

export async function replaceInspectorServers(servers: McpServerConfig[]) {
  const supabase = getSupabase();
  await requireUserId();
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
  await requireUserId();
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
