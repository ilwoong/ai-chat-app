import { mcpResponse } from "@/lib/mcp/http";
import { closeSession } from "@/lib/mcp/sessions";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    await closeSession(id);
    return Response.json({ ok: true });
  } catch (error) {
    return mcpResponse(error);
  }
}
