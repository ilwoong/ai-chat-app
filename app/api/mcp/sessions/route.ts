import { parseConnectBody, readBody, mcpResponse } from "@/lib/mcp/http";
import { listLiveSessions, openSession } from "@/lib/mcp/sessions";
import { requireMcpUser } from "@/lib/mcp/user";

export async function GET(request: Request) {
  try {
    const user = await requireMcpUser(request);
    const connected = await listLiveSessions(user.id, request.signal);
    return Response.json({
      servers: connected.map((server) => ({
        serverId: server.serverId,
        name: server.serverName,
        toolCount: server.catalog.tools.length,
        sessionId: server.sessionId,
        serverVersion: server.serverVersion,
        instructions: server.instructions,
        catalog: server.catalog,
      })),
    });
  } catch (error) {
    return mcpResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireMcpUser(request);
    const body = await readBody(request);
    if (!body.ok) return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
    return Response.json(await openSession(user.id, parseConnectBody(body.value), request.signal));
  } catch (error) {
    return mcpResponse(error);
  }
}
