import { ProtocolError, SdkError, SdkErrorCode, SdkHttpError } from "@modelcontextprotocol/client";

export class McpRouteError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "McpRouteError";
    this.status = status;
  }
}

export function abortError() {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

export function isAbortError(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}

export function mcpFailure(error: unknown) {
  const errors = chain(error);
  if (errors.some(isAbortError)) {
    return { message: "요청이 취소되었습니다.", status: 499, log: "aborted" };
  }

  const route = errors.find((item): item is McpRouteError => item instanceof McpRouteError);
  if (route) return { message: route.message, status: route.status, log: `route ${route.status}` };

  const http = errors.find((item): item is SdkHttpError => item instanceof SdkHttpError);
  if (http) return httpFailure(http.status);

  const code = errors.map(nodeCode).find((item): item is string => Boolean(item));
  const text = errors.map(errorText).join("\n");
  if (code === "ENOENT" || text.includes("ENOENT")) {
    return { message: "명령을 찾을 수 없습니다. 실행 파일 이름을 확인해 주세요.", status: 400, log: "ENOENT" };
  }
  if (isConnectFailure(code, text)) {
    return { message: "MCP 서버에 연결하지 못했습니다.", status: 502, log: code ?? "connect" };
  }

  const sdk = errors.find((item): item is SdkError => item instanceof SdkError);
  if (sdk) return sdkFailure(sdk.code);

  const protocol = errors.find((item): item is ProtocolError => item instanceof ProtocolError);
  if (protocol) {
    const detail = protocol.message.replace(/\s+/g, " ").trim().slice(0, 240);
    return {
      message: detail ? `MCP 요청이 거부되었습니다. ${detail}` : "MCP 요청이 거부되었습니다.",
      status: 400,
      log: `protocol ${protocol.code}`,
    };
  }

  return { message: "MCP 서버와 통신하지 못했습니다.", status: 502, log: code ?? "unknown" };
}

function nodeCode(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return undefined;
  return typeof error.code === "string" ? error.code : undefined;
}

function httpFailure(status: number) {
  if (status === 401 || status === 403) {
    return { message: "MCP 서버 인증에 실패했습니다.", status, log: `http ${status}` };
  }
  if (status === 429) {
    return { message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.", status: 429, log: "http 429" };
  }
  if (status >= 500) {
    return { message: "MCP 서버 오류입니다. 잠시 후 다시 시도해 주세요.", status, log: `http ${status}` };
  }
  const safeStatus = status >= 400 && status < 600 ? status : 502;
  return { message: `MCP 서버가 HTTP ${status}로 응답했습니다.`, status: safeStatus, log: `http ${status}` };
}

function sdkFailure(code: SdkErrorCode) {
  if (code === SdkErrorCode.RequestTimeout) {
    return { message: "MCP 서버 응답 시간이 초과되었습니다.", status: 504, log: code };
  }
  if (code === SdkErrorCode.ConnectionClosed) {
    return { message: "MCP 서버 연결이 닫혔습니다.", status: 502, log: code };
  }
  if (code === SdkErrorCode.CapabilityNotSupported) {
    return { message: "이 서버는 해당 기능을 지원하지 않습니다.", status: 400, log: code };
  }
  return { message: "MCP 서버와 통신하지 못했습니다.", status: 502, log: code };
}

function isConnectFailure(code: string | undefined, text: string) {
  if (code === "ECONNREFUSED" || code === "ECONNRESET" || code === "ENOTFOUND" || code === "EAI_AGAIN") return true;
  return /ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ECONNRESET|fetch failed|bad port/i.test(text);
}

function chain(error: unknown) {
  const seen = new Set<unknown>();
  const items: unknown[] = [];
  const visit = (current: unknown) => {
    if (!current || typeof current !== "object" || seen.has(current)) return;
    seen.add(current);
    items.push(current);
    if ("cause" in current) visit(current.cause);
    if ("errors" in current && Array.isArray(current.errors)) {
      for (const nested of current.errors) visit(nested);
    }
  };
  visit(error);
  return items;
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "";
}
