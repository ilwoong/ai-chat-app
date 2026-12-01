import { GoogleGenAI } from "@google/genai";

import { parseChatRequest } from "@/lib/chat-request";
import { geminiErrorMessage, isAbortError } from "@/lib/gemini-error";

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function sseEvent(encoder: TextEncoder, payload: unknown) {
  return encoder.encode(`data: ${JSON.stringify(payload)}\n\n`);
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  if (!apiKey || !model) {
    return jsonError("서버의 Gemini 설정을 확인해 주세요.", 500);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("요청 형식이 올바르지 않습니다.", 400);
  }

  const messages = parseChatRequest(body);
  if (!messages) return jsonError("보낼 메시지를 확인해 주세요.", 400);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const abort = new AbortController();
      const abortUpstream = () => abort.abort();
      request.signal.addEventListener("abort", abortUpstream);

      try {
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContentStream({
          model,
          contents: messages.map((message) => ({
            role: message.role === "assistant" ? "model" : "user",
            parts: [{ text: message.content }],
          })),
          config: {
            abortSignal: abort.signal,
            automaticContinuation: false,
            systemInstruction: "사용자의 언어로 정확하고 간결하게 답한다.",
          },
        });

        for await (const chunk of response) {
          if (request.signal.aborted) break;
          const text = chunk.text;
          if (!text) continue;
          controller.enqueue(sseEvent(encoder, { text }));
        }

        if (!request.signal.aborted) {
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        }
      } catch (error) {
        if (request.signal.aborted || isAbortError(error)) return;
        const status = error instanceof Error && "status" in error ? error.status : undefined;
        console.error("Gemini request failed", typeof status === "number" ? status : "unknown");
        controller.enqueue(sseEvent(encoder, { error: geminiErrorMessage(error) }));
      } finally {
        request.signal.removeEventListener("abort", abortUpstream);
        try {
          controller.close();
        } catch {
          // The client may already have closed the stream.
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
