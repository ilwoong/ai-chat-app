import { parseConnectBody, readBody, mcpResponse } from "@/lib/mcp/http";
import { openSession } from "@/lib/mcp/sessions";

export async function POST(request: Request) {
  try {
    const body = await readBody(request);
    if (!body.ok) return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
    return Response.json(await openSession(parseConnectBody(body.value), request.signal));
  } catch (error) {
    return mcpResponse(error);
  }
}
