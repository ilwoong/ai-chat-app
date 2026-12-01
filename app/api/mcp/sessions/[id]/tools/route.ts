import { presentToolResult } from "@/lib/mcp/present";
import { mcpResponse, readBody, readNamedBody, readToolArguments } from "@/lib/mcp/http";
import { withSession } from "@/lib/mcp/sessions";
import { requireMcpUser } from "@/lib/mcp/user";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireMcpUser(request);
    const { id } = await context.params;
    const body = await readBody(request);
    if (!body.ok) return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
    const payload = readNamedBody(body.value, "도구");
    const result = await withSession(user.id, id, request.signal, (client, signal) =>
      client.callTool({ name: payload.name, arguments: readToolArguments(payload.arguments) }, { signal }),
    );
    return Response.json(presentToolResult(result));
  } catch (error) {
    return mcpResponse(error);
  }
}
