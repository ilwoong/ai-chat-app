import { readCatalog } from "@/lib/mcp/catalog";
import { mcpResponse } from "@/lib/mcp/http";
import { withSession } from "@/lib/mcp/sessions";
import { requireMcpUser } from "@/lib/mcp/user";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireMcpUser(request);
    const { id } = await context.params;
    const catalog = await withSession(user.id, id, request.signal, (client, signal) => readCatalog(client, signal));
    return Response.json({ catalog });
  } catch (error) {
    return mcpResponse(error);
  }
}
