import { mcpResponse, readBody, readUri } from "@/lib/mcp/http";
import { presentResourceResult } from "@/lib/mcp/present";
import { withSession } from "@/lib/mcp/sessions";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await readBody(request);
    if (!body.ok) return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
    const uri = readUri(body.value);
    const result = await withSession(id, request.signal, (client, signal) => client.readResource({ uri }, { signal }));
    return Response.json(presentResourceResult(result));
  } catch (error) {
    return mcpResponse(error);
  }
}
