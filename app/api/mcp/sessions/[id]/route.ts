import { mcpResponse } from "@/lib/mcp/http";
import { closeSession } from "@/lib/mcp/sessions";
import { requireMcpUser } from "@/lib/mcp/user";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireMcpUser(request);
    const { id } = await context.params;
    await closeSession(user.id, id);
    return Response.json({ ok: true });
  } catch (error) {
    return mcpResponse(error);
  }
}
