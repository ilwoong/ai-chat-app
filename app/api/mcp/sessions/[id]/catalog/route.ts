import { readCatalog } from "@/lib/mcp/catalog";
import { mcpResponse } from "@/lib/mcp/http";
import { withSession } from "@/lib/mcp/sessions";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const catalog = await withSession(id, request.signal, (client, signal) => readCatalog(client, signal));
    return Response.json({ catalog });
  } catch (error) {
    return mcpResponse(error);
  }
}
