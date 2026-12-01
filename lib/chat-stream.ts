type StreamHandlers = {
  onText: (text: string) => void;
  onError: (message: string) => void;
};

function consumeSseBuffer(buffer: string, handlers: StreamHandlers) {
  const events = buffer.split("\n\n");
  const rest = events.pop() ?? "";

  for (const event of events) {
    const data = event
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .join("\n");
    if (!data || data === "[DONE]") continue;

    let payload: { text?: unknown; error?: unknown };
    try {
      payload = JSON.parse(data) as { text?: unknown; error?: unknown };
    } catch {
      throw new Error("응답 형식을 해석하지 못했습니다.");
    }

    if (typeof payload.error === "string" && payload.error) {
      handlers.onError(payload.error);
      continue;
    }
    if (typeof payload.text === "string" && payload.text) {
      handlers.onText(payload.text);
    }
  }

  return rest;
}

export async function readChatStream(response: Response, handlers: StreamHandlers) {
  if (!response.body) throw new Error("응답 스트림을 읽을 수 없습니다.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    buffer = consumeSseBuffer(buffer, handlers);
  }

  buffer += decoder.decode();
  if (buffer.trim()) consumeSseBuffer(`${buffer}\n\n`, handlers);
}
