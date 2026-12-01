import {
  GoogleGenAI,
  type Content,
  type FunctionCall,
  type FunctionDeclaration,
  type Part,
} from "@google/genai";

import type { ChatRequestMessage, ChatToolImage } from "@/lib/chat-types";
import { geminiErrorMessage, isAbortError } from "@/lib/gemini-error";
import { prepareImage } from "@/lib/inspector-image";
import { mcpFailure } from "@/lib/mcp/errors";
import { presentToolResult } from "@/lib/mcp/present";
import { listConnectedTools, withSession } from "@/lib/mcp/sessions";
import type { ToolDefinition } from "@/lib/inspector-types";

const MAX_ROUNDS = 4;
const MODEL_TEXT_LIMIT = 8_000;

export type ChatToolStart = {
  id: string;
  serverName: string;
  name: string;
  arguments: Record<string, unknown>;
};

export type ChatToolFinish = {
  id: string;
  state: "completed" | "failed";
  output?: string;
  images?: ChatToolImage[];
};

type ConnectedTool = {
  sessionId: string;
  serverName: string;
  toolName: string;
  declaration: FunctionDeclaration;
};

type Emit = {
  text: (text: string) => void;
  tool: (tool: ChatToolStart) => void;
  toolResult: (result: ChatToolFinish) => void;
  error: (message: string) => void;
};

export async function runChatTurn(
  input: {
    apiKey: string;
    model: string;
    messages: ChatRequestMessage[];
    signal: AbortSignal;
    userId: string;
  },
  emit: Emit,
) {
  let connected: ConnectedTool[] = [];
  try {
    connected = await declarations(input.userId, input.signal);
  } catch (error) {
    if (input.signal.aborted || isAbortError(error)) return;
    emit.error("연결된 MCP 도구를 읽지 못했습니다.");
    return;
  }

  const contents: Content[] = input.messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));
  const ai = new GoogleGenAI({ apiKey: input.apiKey });
  const tools = connected.length > 0 ? [{ functionDeclarations: connected.map((tool) => tool.declaration) }] : undefined;
  const systemInstruction = connected.length
    ? "사용자의 언어로 정확하고 간결하게 답한다. 제공된 MCP 도구로 확인할 수 있는 내용은 도구를 호출한 뒤, 그 결과를 바탕으로 최종 답을 작성한다."
    : "사용자의 언어로 정확하고 간결하게 답한다.";

  try {
    for (let round = 0; round < MAX_ROUNDS; round += 1) {
      if (input.signal.aborted) return;
      const response = await ai.models.generateContentStream({
        model: input.model,
        contents,
        config: {
          abortSignal: input.signal,
          automaticContinuation: false,
          automaticFunctionCalling: { disable: true },
          systemInstruction,
          tools,
        },
      });
      const modelParts: Part[] = [];
      const calls: FunctionCall[] = [];
      for await (const chunk of response) {
        if (input.signal.aborted) return;
        const parts = chunk.candidates?.[0]?.content?.parts ?? [];
        modelParts.push(...parts);
        for (const part of parts) {
          if (part.functionCall?.name) calls.push(part.functionCall);
        }
        if (chunk.text) emit.text(chunk.text);
      }
      if (modelParts.length > 0) contents.push({ role: "model", parts: modelParts });
      if (calls.length === 0 || connected.length === 0) return;
      if (round === MAX_ROUNDS - 1) {
        emit.error("도구 호출이 너무 많아 답변을 마무리하지 못했습니다.");
        return;
      }
      contents.push({ role: "user", parts: await Promise.all(calls.map((call) => runCall(call, connected, input.userId, input.signal, emit))) });
    }
  } catch (error) {
    if (input.signal.aborted || isAbortError(error)) return;
    emit.error(geminiErrorMessage(error));
  }
}

async function declarations(userId: string, signal: AbortSignal) {
  const groups = await listConnectedTools(userId, signal);
  const used = new Set<string>();
  const tools: ConnectedTool[] = [];
  for (const group of groups) {
    for (const tool of group.tools) {
      const name = functionName(group.serverName, tool.name, used);
      tools.push({
        sessionId: group.sessionId,
        serverName: group.serverName,
        toolName: tool.name,
        declaration: {
          name,
          description: `[${group.serverName}] ${tool.description?.trim() || tool.name}`,
          parametersJsonSchema: parameterSchema(tool),
        },
      });
    }
  }
  return tools;
}

async function runCall(call: FunctionCall, tools: ConnectedTool[], userId: string, signal: AbortSignal, emit: Emit): Promise<Part> {
  const id = call.id?.trim() || crypto.randomUUID();
  const name = call.name ?? "";
  const match = tools.find((tool) => tool.declaration.name === name);
  const args = recordArguments(call.args);
  emit.tool({
    id,
    serverName: match?.serverName ?? "MCP",
    name: match?.toolName ?? name,
    arguments: args,
  });
  if (!match) {
    const output = "연결되지 않은 도구입니다.";
    emit.toolResult({ id, state: "failed", output });
    return functionResult(call, { error: output });
  }
  try {
    const result = await withSession(userId, match.sessionId, signal, (client, active) =>
      client.callTool({ name: match.toolName, arguments: args }, { signal: active }),
    );
    const presented = presentToolResult(result);
    const images = cardImages(presented.content);
    const output = cardOutput(presented.content) ?? (images.length > 0 ? undefined : "결과를 반환했습니다.");
    emit.toolResult({
      id,
      state: presented.isError ? "failed" : "completed",
      ...(output ? { output } : {}),
      ...(images.length > 0 ? { images } : {}),
    });
    return functionResult(call, modelPayload(presented));
  } catch (error) {
    if (signal.aborted || isAbortError(error)) throw error;
    const output = mcpFailure(error).message;
    emit.toolResult({ id, state: "failed", output });
    return functionResult(call, { error: output });
  }
}

function functionResult(call: FunctionCall, response: Record<string, unknown>): Part {
  return {
    functionResponse: {
      ...(call.id ? { id: call.id } : {}),
      name: call.name,
      response,
    },
  };
}

function parameterSchema(tool: ToolDefinition) {
  return {
    type: "object",
    properties: tool.inputSchema?.properties ?? {},
    ...(tool.inputSchema?.required?.length ? { required: tool.inputSchema.required } : {}),
  };
}

function functionName(serverName: string, toolName: string, used: Set<string>) {
  const raw = `${serverName}_${toolName}`.replace(/[^a-zA-Z0-9_.:-]/g, "_").replace(/^[^a-zA-Z_]+/, "");
  const base = (raw || "tool").slice(0, 100);
  let name = base;
  let index = 2;
  while (used.has(name)) {
    const suffix = `_${index}`;
    name = `${base.slice(0, 100 - suffix.length)}${suffix}`;
    index += 1;
  }
  used.add(name);
  return name;
}

function recordArguments(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function cardOutput(content: { type: string; text?: string; data?: string; mimeType?: string }[]) {
  const lines = content.map((block) => {
    if (block.type === "image" && block.data) return "";
    if (block.type === "image") return block.text?.trim() || `이미지를 반환했습니다. (${block.mimeType ?? "image"})`;
    return block.text?.trim() ?? "";
  });
  const text = lines.filter(Boolean).join("\n");
  if (!text) return undefined;
  return text.length > 500 ? `${text.slice(0, 500)}…` : text;
}

function cardImages(content: { type: string; mimeType?: string; data?: string }[]): ChatToolImage[] {
  return content.flatMap((block) => {
    if (block.type !== "image" || !block.data) return [];
    const prepared = prepareImage(block.mimeType, block.data);
    if (!prepared || prepared === "too-large") return [];
    return [{ mimeType: prepared.mime, data: prepared.data }];
  });
}

function modelPayload(result: ReturnType<typeof presentToolResult>): Record<string, unknown> {
  const content = result.content.map((block) => {
    if (block.type === "image") {
      return { type: "image", mimeType: block.mimeType, note: "이미지가 반환되었습니다." };
    }
    const text = block.text ?? "";
    return {
      type: block.type,
      ...(text ? { text: text.slice(0, MODEL_TEXT_LIMIT) } : {}),
      ...(block.mimeType ? { mimeType: block.mimeType } : {}),
      ...(block.uri ? { uri: block.uri } : {}),
      ...(block.name ? { name: block.name } : {}),
    };
  });
  const payload: Record<string, unknown> = result.isError ? { error: content } : { output: content };
  if (result.structuredContent !== undefined) {
    try {
      const structured = JSON.stringify(result.structuredContent);
      if (structured.length <= MODEL_TEXT_LIMIT) payload.structured = result.structuredContent;
    } catch {
      // Skip structured content that cannot be sent back to the model.
    }
  }
  return payload;
}
