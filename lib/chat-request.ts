import type { ChatRequestMessage, ChatRole } from "@/lib/chat-types";

const MAX_MESSAGES = 40;
const MAX_CONTENT_LENGTH = 16000;

function isRole(value: unknown): value is ChatRole {
  return value === "user" || value === "assistant";
}

export function parseChatRequest(body: unknown): ChatRequestMessage[] | null {
  if (!body || typeof body !== "object" || !("messages" in body)) return null;
  const messages = (body as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0) return null;

  const parsed: ChatRequestMessage[] = [];
  for (const item of messages) {
    if (!item || typeof item !== "object") return null;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if (!isRole(role) || typeof content !== "string") return null;
    const trimmed = content.trim();
    if (!trimmed) continue;
    if (trimmed.length > MAX_CONTENT_LENGTH) return null;

    const last = parsed.at(-1);
    if (last?.role === role) {
      const combined = `${last.content}\n\n${trimmed}`;
      if (combined.length > MAX_CONTENT_LENGTH) return null;
      last.content = combined;
      continue;
    }
    parsed.push({ role, content: trimmed });
  }

  if (
    parsed.length === 0 ||
    parsed.length > MAX_MESSAGES ||
    parsed[0]?.role !== "user" ||
    parsed.at(-1)?.role !== "user"
  ) {
    return null;
  }
  for (let index = 0; index < parsed.length; index += 1) {
    const expected = index % 2 === 0 ? "user" : "assistant";
    if (parsed[index]?.role !== expected) return null;
  }

  return parsed;
}
