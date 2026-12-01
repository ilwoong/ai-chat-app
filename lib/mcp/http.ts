import { isServerConfig, validateServer } from "@/lib/inspector-config";
import type { McpServerConfig } from "@/lib/inspector-types";
import { McpRouteError, isAbortError, mcpFailure } from "@/lib/mcp/errors";

export async function readBody(request: Request) {
  try {
    return { ok: true as const, value: (await request.json()) as unknown };
  } catch {
    return { ok: false as const };
  }
}

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export function mcpResponse(error: unknown) {
  const failure = mcpFailure(error);
  if (!isAbortError(error)) console.error("MCP request failed", failure.log);
  if (failure.status === 499) return new Response(null, { status: 499 });
  return jsonError(failure.message, failure.status);
}

export function parseConnectBody(body: unknown): McpServerConfig {
  if (!isServerConfig(body)) throw new McpRouteError("서버 설정을 확인해 주세요.", 400);
  const message = Object.values(validateServer(body, [body]))[0];
  if (message) throw new McpRouteError(message, 400);
  return body;
}

export function readNamedBody(body: unknown, label: string) {
  if (!isRecord(body) || typeof body.name !== "string" || body.name.trim() === "") {
    throw new McpRouteError(`${label} 이름이 필요합니다.`, 400);
  }
  return { name: body.name.trim(), arguments: body.arguments };
}

export function readToolArguments(value: unknown) {
  if (value === undefined) return {};
  if (!isRecord(value)) throw new McpRouteError("도구 인수는 객체여야 합니다.", 400);
  return value;
}

export function readPromptArguments(value: unknown) {
  if (value === undefined) return {};
  if (!isRecord(value)) throw new McpRouteError("프롬프트 인수는 객체여야 합니다.", 400);
  const args: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string") throw new McpRouteError("프롬프트 인수 값은 문자열이어야 합니다.", 400);
    args[key] = entry;
  }
  return args;
}

export function readUri(body: unknown) {
  if (!isRecord(body) || typeof body.uri !== "string" || body.uri.trim() === "") {
    throw new McpRouteError("리소스 URI가 필요합니다.", 400);
  }
  return body.uri;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
