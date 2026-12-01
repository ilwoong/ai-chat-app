import { parseChatRequest } from "@/lib/chat-request";
import { runChatTurn } from "@/lib/chat-tools";
import { isAbortError } from "@/lib/gemini-error";
import { requireApiUser } from "@/lib/supabase/api-user";

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function sseEvent(encoder: TextEncoder, payload: unknown) {
  return encoder.encode(`data: ${JSON.stringify(payload)}\n\n`);
}

export async function POST(request: Request) {
  const user = await requireApiUser(request);
  if (!user) return jsonError("로그인이 필요합니다.", 401);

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
        await runChatTurn(
          { apiKey, model, messages, signal: abort.signal, userId: user.id },
          {
            text: (text) => controller.enqueue(sseEvent(encoder, { text })),
            tool: (tool) => controller.enqueue(sseEvent(encoder, { tool })),
            toolResult: (toolResult) => controller.enqueue(sseEvent(encoder, { toolResult })),
            error: (message) => controller.enqueue(sseEvent(encoder, { error: message })),
          },
        );
        if (!request.signal.aborted) controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      } catch (error) {
        if (request.signal.aborted || isAbortError(error)) return;
        console.error("Gemini request failed");
        controller.enqueue(sseEvent(encoder, { error: "응답을 가져오지 못했습니다. 다시 시도해 주세요." }));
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
